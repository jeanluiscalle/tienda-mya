<?php
// Resumen general y reportes. Aquí está la única definición de ventas, gastos y utilidad del sistema:
//   utilidad bruta = ventas − costo de lo vendido
//   utilidad neta  = utilidad bruta − gastos del negocio
// Las compras de mercadería se informan aparte: ya se descuentan, unidad por unidad, al vender.
declare(strict_types=1);

if (!defined('MYA_API')) { http_response_code(404); exit; }

const PERIODOS = ['dia', 'semana', 'quincena', 'mes'];
const BARRAS = ['dia' => 14, 'semana' => 10, 'quincena' => 12, 'mes' => 12];

/** [desde, hasta] del periodo que contiene la fecha. Semana de lunes a domingo; quincena del 1 al 15 y del 16 a fin de mes. */
function periodoDe(string $p, string $f): array
{
    $x = new DateTimeImmutable($f);
    return match ($p) {
        'dia' => [$f, $f],
        'semana' => [$l = sumarDias($f, 1 - (int) $x->format('N')), sumarDias($l, 6)],
        'quincena' => (int) $x->format('j') <= 15 ? [$x->format('Y-m-01'), $x->format('Y-m-15')] : [$x->format('Y-m-16'), $x->format('Y-m-t')],
        'mes' => [$x->format('Y-m-01'), $x->format('Y-m-t')],
    };
}

function diasEntre(string $a, string $b): int
{
    return (int) (new DateTimeImmutable($a))->diff(new DateTimeImmutable($b))->format('%r%a');
}

function cifras(string $desde, string $hasta): array
{
    $fin = sumarDias($hasta, 1);
    $v = q('SELECT COUNT(*) n, COALESCE(SUM(total), 0) ventas, COALESCE(SUM(costo), 0) costo FROM ventas WHERE anulada IS NULL AND f >= ? AND f < ?', [$desde, $fin])->fetch();
    $g = q("SELECT COALESCE(SUM(IF(categoria = 'mercaderia', 0, monto)), 0) gastos, COALESCE(SUM(IF(categoria = 'mercaderia', monto, 0)), 0) compras FROM gastos WHERE f BETWEEN ? AND ?", [$desde, $hasta])->fetch();
    $sinCosto = (float) q('SELECT COALESCE(SUM(i.importe), 0) FROM venta_items i JOIN ventas v ON v.id = i.venta_id WHERE v.anulada IS NULL AND i.costo = 0 AND v.f >= ? AND v.f < ?', [$desde, $fin])->fetchColumn();
    $ventas = (float) $v['ventas'];
    $costo = (float) $v['costo'];
    $gastos = (float) $g['gastos'];
    return ['n' => (int) $v['n'], 'ventas' => $ventas, 'costo' => $costo, 'bruta' => round($ventas - $costo, 2), 'gastos' => $gastos,
        'neta' => round($ventas - $costo - $gastos, 2), 'compras' => (float) $g['compras'], 'sin_costo' => $sinCosto];
}

/** Productos por unidades vendidas. El importe es antes del descuento de la venta. */
function rankingProductos(string $desde, string $hasta, int $n): array
{
    return filas(q("SELECT MAX(i.descripcion) nombre, MAX(i.categoria) categoria, SUM(i.cantidad) cantidad, SUM(i.importe) importe FROM venta_items i JOIN ventas v ON v.id = i.venta_id
        WHERE v.anulada IS NULL AND v.f >= ? AND v.f < ? GROUP BY COALESCE(i.producto_id, i.descripcion) ORDER BY cantidad DESC, importe DESC, nombre LIMIT $n", [$desde, sumarDias($hasta, 1)])->fetchAll());
}

/** Clientes por monto comprado. Las ventas a público general no entran. */
function rankingClientes(string $desde, string $hasta, int $n): array
{
    return filas(q("SELECT c.id, c.nombre, c.telefono, COUNT(*) compras, SUM(v.total) total FROM ventas v JOIN clientes c ON c.id = v.cliente_id
        WHERE v.anulada IS NULL AND v.f >= ? AND v.f < ? GROUP BY c.id ORDER BY total DESC, compras DESC, c.nombre LIMIT $n", [$desde, sumarDias($hasta, 1)])->fetchAll());
}

/** Ventas, costo y gastos de cada día: ['2026-12-22' => [ventas, costo, gastos]]. */
function porDia(string $desde, string $hasta): array
{
    $r = [];
    foreach (q('SELECT DATE(f) d, SUM(total) v, SUM(costo) c FROM ventas WHERE anulada IS NULL AND f >= ? AND f < ? GROUP BY d', [$desde, sumarDias($hasta, 1)])->fetchAll() as $x) $r[$x['d']] = [(float) $x['v'], (float) $x['c'], 0.0];
    foreach (q("SELECT f d, SUM(monto) g FROM gastos WHERE categoria <> 'mercaderia' AND f BETWEEN ? AND ? GROUP BY f", [$desde, $hasta])->fetchAll() as $x) $r[$x['d']] = [$r[$x['d']][0] ?? 0.0, $r[$x['d']][1] ?? 0.0, (float) $x['g']];
    ksort($r);
    return $r;
}

/** Agrupa los días en los periodos indicados [[desde, hasta], …]. */
function agrupar(array $periodos): array
{
    $dias = porDia($periodos[0][0], end($periodos)[1]);
    return array_map(function ($p) use ($dias) {
        $s = [0.0, 0.0, 0.0];
        foreach ($dias as $d => $x) if ($d >= $p[0] && $d <= $p[1]) foreach ($x as $k => $v) $s[$k] += $v;
        return ['desde' => $p[0], 'hasta' => $p[1], 'ventas' => round($s[0], 2), 'gastos' => round($s[2], 2), 'neta' => round($s[0] - $s[1] - $s[2], 2)];
    }, $periodos);
}

function a_resumen(array $d): array
{
    requiere('admin');
    $p = uno_de(t($d, 'periodo', 10), PERIODOS, 'periodo');
    $ref = min(fecha($d, 'ref', hoy()), hoy());
    [$desde, $hasta] = periodoDe($p, $ref);

    // Un periodo en curso se compara con los mismos días del anterior, no con el anterior completo.
    [$aDesde, $aHasta] = periodoDe($p, sumarDias($desde, -1));
    $enCurso = $hasta > hoy();
    if ($enCurso) $aHasta = min($aHasta, sumarDias($aDesde, diasEntre($desde, hoy())));

    // El gráfico termina en el periodo actual, o en el elegido si es más antiguo que lo que cabe.
    $fin = periodoDe($p, hoy());
    $lista = [];
    for ($x = $fin, $i = 0; $i < BARRAS[$p]; $i++, $x = periodoDe($p, sumarDias($x[0], -1))) array_unshift($lista, $x);
    if ($desde < $lista[0][0]) {
        $lista = [];
        for ($x = [$desde, $hasta], $i = 0; $i < BARRAS[$p]; $i++, $x = periodoDe($p, sumarDias($x[0], -1))) array_unshift($lista, $x);
    }

    [$mDesde, $mHasta] = periodoDe('mes', $ref);
    return [
        'periodo' => $p, 'desde' => $desde, 'hasta' => $hasta, 'en_curso' => $enCurso,
        'actual' => cifras($desde, $hasta), 'anterior' => ['desde' => $aDesde, 'hasta' => $aHasta] + cifras($aDesde, $aHasta),
        'serie' => agrupar($lista),
        'mes' => $mDesde, 'productos' => rankingProductos($mDesde, $mHasta, 5), 'clientes' => rankingClientes($mDesde, $mHasta, 5),
        'reponer' => filas(q('SELECT id, nombre, stock, stock_min FROM productos WHERE activo = 1 AND (stock < 0 OR (stock_min > 0 AND stock <= stock_min)) ORDER BY stock - stock_min, nombre LIMIT 6')->fetchAll()),
        'reponer_total' => (int) q('SELECT COUNT(*) FROM productos WHERE activo = 1 AND (stock < 0 OR (stock_min > 0 AND stock <= stock_min))')->fetchColumn(),
    ];
}

function a_reporte(array $d): array
{
    requiere('admin');
    [$desde, $hasta] = rangoPedido($d);
    $r = [$desde, sumarDias($hasta, 1)];
    $periodos = [];
    // Día por día hasta 31 días; por mes en periodos más largos (recortado a las fechas pedidas).
    $por = diasEntre($desde, $hasta) <= 31 ? 'dia' : 'mes';
    for ($f = $desde; $f <= $hasta; $f = sumarDias($x[1], 1)) { $x = periodoDe($por, $f); $periodos[] = [max($x[0], $desde), min($x[1], $hasta)]; }
    return [
        'desde' => $desde, 'hasta' => $hasta, 'por' => $por, 'cifras' => cifras($desde, $hasta), 'detalle' => agrupar($periodos),
        'metodos' => filas(q('SELECT metodo nombre, COUNT(*) compras, SUM(total) total FROM ventas WHERE anulada IS NULL AND f >= ? AND f < ? GROUP BY metodo ORDER BY total DESC', $r)->fetchAll()),
        'categorias' => filas(q('SELECT i.categoria nombre, SUM(i.cantidad) cantidad, SUM(i.importe) total FROM venta_items i JOIN ventas v ON v.id = i.venta_id WHERE v.anulada IS NULL AND v.f >= ? AND v.f < ? GROUP BY i.categoria ORDER BY total DESC', $r)->fetchAll()),
        'gastos' => filas(q('SELECT categoria nombre, SUM(monto) total FROM gastos WHERE f BETWEEN ? AND ? GROUP BY categoria ORDER BY total DESC', [$desde, $hasta])->fetchAll()),
        'productos' => rankingProductos($desde, $hasta, 100), 'clientes' => rankingClientes($desde, $hasta, 100),
        'inventario' => array_map(floatval(...), q('SELECT COALESCE(SUM(GREATEST(stock, 0) * costo), 0) costo, COALESCE(SUM(GREATEST(stock, 0) * precio), 0) venta FROM productos WHERE activo = 1')->fetch()),
    ];
}
