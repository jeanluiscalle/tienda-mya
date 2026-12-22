<?php
// Datos de la demostración: 28 productos, 12 clientes y 100 ventas en los últimos cuatro meses, con el mes actual muy fuerte.
// Solo actúa con 'demo' => true en la configuración: ahí la cuenta entra sola y los ejemplos se restablecen cada día.
declare(strict_types=1);

if (!defined('MYA_API')) { http_response_code(404); exit; }

/** Abre la sesión de demostración sin pedir contraseña y, si los ejemplos son de otro día, los carga de nuevo. */
function abrirDemo(): void
{
    if (yo()) { restablecerDemo(false); return; }
    $u = q("SELECT * FROM usuarios WHERE rol = 'admin' AND activo = 1 ORDER BY creado LIMIT 1")->fetch();
    if (!$u) return;
    $_SESSION['uid'] = $u['id'];
    $_SESSION['h'] = huella($u['clave']);
    restablecerDemo(false);
}

/** Con $ahora = false solo carga si los ejemplos son de un día anterior. Devuelve si cargó. */
function restablecerDemo(bool $ahora): bool
{
    db()->exec('CREATE TABLE IF NOT EXISTS demo_carga (id TINYINT NOT NULL PRIMARY KEY, f DATETIME NOT NULL) ENGINE=InnoDB');
    $toca = function () use ($ahora): bool {
        $f = q('SELECT f FROM demo_carga WHERE id = 1')->fetchColumn();
        return !$f || ($ahora ? strtotime($f) < time() - 60 : substr($f, 0, 10) < hoy());
    };
    if (!$toca()) return false;
    // Si dos personas entran a la vez, una carga y la otra espera.
    if (!q("SELECT GET_LOCK(CONCAT(DATABASE(), '.demo'), 20)")->fetchColumn()) return false;
    try {
        if (!$toca()) return false;
        cargarDemo();
        q('REPLACE INTO demo_carga (id, f) VALUES (1, ?)', [ahora()]);
        return true;
    } finally {
        q("SELECT RELEASE_LOCK(CONCAT(DATABASE(), '.demo'))");
    }
}

function a_demo_restablecer(array $d): bool
{
    if (!config()['demo']) throw new ErrorApi('Acción desconocida.', 404);
    requiere('admin');
    if (!restablecerDemo(true)) throw new ErrorApi('La demostración se restableció hace un momento. Espera un minuto.');
    return true;
}

function elegir(array $pesos): int
{
    $x = mt_rand(1, array_sum($pesos));
    foreach ($pesos as $i => $p) if (($x -= $p) <= 0) return $i;
    return 0;
}

/** BORRA productos, clientes, ventas y gastos, y carga los ejemplos. Necesita una sesión de administrador. */
function cargarDemo(): void
{
    if (!config()['demo']) throw new ErrorApi('Esta base no es de demostración: no se cambió nada.');
    mt_srand(2026);

    // Los precios de pines (paquetes), gorras Sullana (35) y gorras unisex (25) salen de los carteles de la tienda; el resto es de ejemplo.
    // nombre, categoría, precio, costo, mínimo, stock que queda, peso en ventas
    $catalogo = [
        ['Pin para Crocs', 'Pines para Crocs', 4, 1.1, 100, 640, 26], ['Gorra Sullana bordada', 'Gorras', 35, 17, 8, 14, 13], ['Gorra unisex', 'Gorras', 25, 12, 8, 21, 8],
        ['Peluche llavero Stitch', 'Peluches y llaveros', 28, 14, 6, 4, 9], ['Peluche llavero de personaje', 'Peluches y llaveros', 18, 8, 8, 17, 7], ['Llavero Hello Kitty', 'Peluches y llaveros', 15, 6.5, 6, 0, 5],
        ['Caja sorpresa Stitch', 'Juguetería', 38, 21, 6, 9, 8], ['Auto Hot Wheels', 'Juguetería', 15, 8.5, 12, 26, 8], ['Juego de cartas UNO', 'Juguetería', 18, 8, 6, 11, 5], ['Figura Toy Story', 'Juguetería', 32, 17, 4, 7, 4], ['Muñeca de colección', 'Juguetería', 45, 24, 3, 5, 3],
        ['Taza de anime', 'Regalos', 25, 11, 6, 12, 8], ['Caja de regalo sorpresa', 'Regalos', 55, 28, 4, 3, 6], ['Lámpara de mascota', 'Regalos', 42, 22, 4, 8, 4], ['Árbol de la abundancia', 'Regalos', 35, 16, 4, 6, 4], ['Set de brochas de maquillaje', 'Regalos', 30, 14, 4, 9, 5],
        ['Vaso I love Sullana', 'Souvenirs', 15, 6, 8, 15, 6], ['Botón Sullana', 'Souvenirs', 5, 1.5, 20, 48, 7], ['Imán Sullana', 'Souvenirs', 8, 2.5, 15, 33, 6], ['Peluche sacerdote', 'Souvenirs', 60, 32, 2, 2, 2],
        ['Collar de jade', 'Bisutería y accesorios', 20, 8, 6, 13, 5], ['Pulsera roja con dije', 'Bisutería y accesorios', 10, 3, 12, 30, 7], ['Colet de seda', 'Bisutería y accesorios', 5, 1.6, 15, 41, 5], ['Pañoleta estampada', 'Bisutería y accesorios', 22, 10, 5, 0, 3],
        ['Lapicero con borrador', 'Librería', 4, 1.5, 20, 52, 6], ['Agenda ilustrada', 'Librería', 28, 14, 5, 10, 4], ['Set de stickers', 'Librería', 6, 2, 15, 36, 5], ['Polo bordado', 'Ropa', 40, 21, 4, 8, 4],
    ];
    $paquetesPin = [['cant' => 3, 'gratis' => 0, 'precio' => 10], ['cant' => 6, 'gratis' => 1, 'precio' => 20], ['cant' => 12, 'gratis' => 2, 'precio' => 40]];
    $personas = ['Rosa Elena Chunga', 'Luis Alberto Nima', 'Carmen Saavedra', 'Jorge Atoche', 'Milagros Yarlequé', 'Pedro Ruesta', 'Fiorella Zapata', 'Diana Carolina Ruiz', 'Marco Antonio Silva', 'Lucía Fernanda Coronado', 'Kevin Valladolid', 'Ana Paula Crisanto'];

    // 1. Fechas de las ventas, en orden. Más movimiento en fin de semana y, este mes, cada vez más hacia hoy.
    $mes = [date('Y-m-01')];
    for ($i = 1; $i < 4; $i++) $mes[] = date('Y-m-01', strtotime(sumarDias($mes[$i - 1], -1)));
    $momentos = [];
    foreach ([56, 19, 13, 12] as $i => $cuantas) {
        $ultimo = $i === 0 ? (int) date('j') : (int) date('t', strtotime($mes[$i]));
        $pesos = [];
        for ($d = 1; $d <= $ultimo; $d++) $pesos[$d] = (date('N', strtotime($mes[$i]) + 86400 * ($d - 1)) >= 6 ? 6 : 3) + ($i === 0 ? intdiv($d, 3) : 0);
        for ($k = 0; $k < $cuantas; $k++) {
            $dia = $i === 0 && $k < 5 ? $ultimo : elegir($pesos);
            $momento = strtotime(sprintf('%s-%02d', substr($mes[$i], 0, 7), $dia)) + mt_rand(9 * 60, 20 * 60 + 30) * 60;
            if ($momento > time()) $momento = max(strtotime('today'), time() - mt_rand(5, 170) * 60);
            $momentos[] = [$momento, $i === 0];
        }
    }
    sort($momentos);

    // 2. Qué se llevó cada quien. Los primeros clientes compran más seguido.
    $ventas = [];
    $usado = array_fill(0, count($catalogo), 0);
    foreach ($momentos as [$momento, $fuerte]) {
        $items = [];
        $varios = elegir($fuerte ? [0, 2, 5, 5, 3] : [0, 4, 5, 3]);
        while (count($items) < $varios) {
            $i = elegir(array_column($catalogo, 6));
            if (isset($items[$i])) continue;
            $paquete = $i === 0 && mt_rand(1, 10) > 1 ? $paquetesPin[elegir($fuerte ? [3, 4, 3] : [5, 3, 1])] : null;
            $n = $paquete ? 1 : ($catalogo[$i][2] <= 15 ? mt_rand(1, $fuerte ? 4 : 3) : ($fuerte && mt_rand(1, 4) === 1 ? 2 : 1));
            $items[$i] = [$n, $paquete];
            $usado[$i] += $n * ($paquete ? $paquete['cant'] + $paquete['gratis'] : 1);
        }
        $ventas[] = [$momento, $items, mt_rand(1, 100) <= 62 ? elegir([14, 11, 9, 7, 6, 4, 3, 3, 2, 2, 1, 1]) : null];
    }

    // 3. Guardar todo con las mismas funciones que usa el sistema, y ponerle la fecha que le toca.
    enTransaccion(function () {
        foreach (['movimientos', 'venta_items', 'ventas', 'gastos', 'productos', 'clientes'] as $t) q("DELETE FROM $t");
        actualizar('negocio', '1', ['nombre' => "Tienda M&A", 'telefono' => '961 223 995', 'direccion' => 'Calle Espinar 678A, Sullana', 'mensaje' => 'Que todo lo bueno te siga, te encuentre y se quede contigo.']);
    });
    $inicio = date('Y-m-01 08:00:00', strtotime($mes[3]));
    $ids = $clientes = [];
    foreach ($catalogo as $i => [$nombre, $cat, $precio, $costo, $min, $queda]) {
        $ids[] = a_producto_guardar(['nombre' => $nombre, 'codigo' => sprintf('MA-%03d', $i + 1), 'categoria' => $cat, 'precio' => $precio, 'costo' => $costo, 'stock_min' => $min, 'stock' => $queda + $usado[$i], 'paquetes' => $i === 0 ? $paquetesPin : []])['id'];
    }
    q('UPDATE movimientos SET f = ?', [$inicio]);
    foreach ($personas as $i => $nombre) $clientes[] = a_cliente_guardar(['nombre' => $nombre, 'telefono' => sprintf('900 000 %03d', $i + 1), 'notas' => 'Cliente de ejemplo'])['id'];
    foreach ($ventas as [$momento, $items, $c]) {
        $l = [];
        foreach ($items as $i => [$n, $paquete]) $l[] = ['producto_id' => $ids[$i], 'cantidad' => $n, 'precio' => $catalogo[$i][2], 'paquete' => $paquete];
        $id = uuid();
        a_venta_crear(['id' => $id, 'metodo' => METODOS[elegir([34, 38, 14, 8, 6])], 'cliente_id' => $c === null ? '' : $clientes[$c], 'items' => $l]);
        $f = date('Y-m-d H:i:s', $momento);
        q('UPDATE ventas SET f = ? WHERE id = ?', [$f, $id]);
        q('UPDATE movimientos SET f = ? WHERE venta_id = ?', [$f, $id]);
    }

    $gastos = [[3, 'alquiler', 'Alquiler del local', 90], [5, 'servicios', 'Internet y luz', 65], [9, 'transporte', 'Envío de mercadería desde Lima', 38], [14, 'empaques', 'Bolsas y papel de regalo', 32], [18, 'publicidad', 'Publicidad en Facebook', 30]];
    foreach ($mes as $i => $m) {
        foreach ($gastos as [$dia, $cat, $texto, $monto]) if (($f = sumarDias($m, $dia - 1)) <= hoy()) a_gasto_guardar(['f' => $f, 'categoria' => $cat, 'descripcion' => $texto, 'monto' => $cat === 'alquiler' ? $monto : round($monto * (1.25 - 0.12 * $i)), 'metodo' => $cat === 'alquiler' ? 'Transferencia' : 'Yape']);
        if (($f = sumarDias($m, 1)) <= hoy()) a_gasto_guardar(['f' => $f, 'categoria' => 'mercaderia', 'descripcion' => 'Reposición de mercadería', 'monto' => [1450, 720, 480, 390][$i], 'metodo' => 'Transferencia']);
    }
}
