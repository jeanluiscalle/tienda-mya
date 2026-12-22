<?php
// Productos, inventario, ventas, clientes y gastos.
declare(strict_types=1);

if (!defined('MYA_API')) { http_response_code(404); exit; }

/** El costo es información del dueño: el vendedor no lo recibe. */
function sinCosto(array $l, array $yo): array
{
    return $yo['rol'] === 'admin' ? $l : array_map(function ($f) { unset($f['costo']); return $f; }, $l);
}

/** Única forma de cambiar el stock: deja un movimiento con su responsable. Va dentro de una transacción. */
function moverStock(array $yo, string $id, string $tipo, float $cantidad, string $motivo = '', ?string $venta = null): void
{
    $s = q('SELECT stock FROM productos WHERE id = ? FOR UPDATE', [$id])->fetchColumn();
    if ($s === false) throw new ErrorApi('No se encontró el producto.', 404);
    $stock = round((float) $s + $cantidad, 2);
    if ($tipo === 'salida' && $stock < 0) throw new ErrorApi('No hay stock suficiente para esa salida.');
    q('UPDATE productos SET stock = ? WHERE id = ?', [$stock, $id]);
    insertar('movimientos', ['producto_id' => $id, 'venta_id' => $venta, 'f' => ahora(), 'tipo' => $tipo, 'cantidad' => $cantidad, 'stock' => $stock, 'motivo' => $motivo, 'usuario' => $yo['nombre']]);
}

// ---------- productos ----------

function a_productos(array $d): array
{
    $yo = requiere();
    return array_map(fn ($p) => ['paquetes' => json_decode($p['paquetes'], true) ?: []] + $p, sinCosto(filas(q('SELECT id, codigo, nombre, categoria, precio, costo, paquetes, stock, stock_min, activo FROM productos ORDER BY nombre')->fetchAll()), $yo));
}

/** Precios por paquete, como «6 por S/ 20 y 1 gratis»: [{cant, gratis, precio}]. */
function paquetesPedidos(array $d): array
{
    $l = $d['paquetes'] ?? [];
    if (!is_array($l) || count($l) > 5) throw new ErrorApi('Un producto admite hasta 5 paquetes.');
    $r = [];
    foreach ($l as $x) {
        if (!is_array($x)) throw new ErrorApi('Paquete no válido.');
        $cant = entero($x, 'cant', 'Unidades del paquete');
        $gratis = entero($x, 'gratis', 'Unidades gratis');
        $precio = positivo($x, 'precio', 'Precio del paquete');
        if ($cant < 1 || $cant + $gratis < 2 || $precio <= 0) throw new ErrorApi('Cada paquete necesita al menos 2 unidades y un precio.');
        $r[] = ['cant' => $cant, 'gratis' => $gratis, 'precio' => $precio];
    }
    return $r;
}

function a_producto_guardar(array $d): array
{
    $yo = requiere('admin');
    $id = t($d, 'id', 36);
    $datos = [
        'codigo' => t($d, 'codigo', 60), 'nombre' => t($d, 'nombre', 200), 'categoria' => uno_de(t($d, 'categoria', 40), CATEGORIAS, 'categoría'),
        'precio' => positivo($d, 'precio', 'Precio'), 'costo' => positivo($d, 'costo', 'Costo'), 'stock_min' => positivo($d, 'stock_min', 'Stock mínimo'), 'paquetes' => json(paquetesPedidos($d)),
    ];
    if (mb_strlen($datos['nombre']) < 2) throw new ErrorApi('Escribe el nombre del producto.');
    if ($datos['precio'] <= 0) throw new ErrorApi('Escribe el precio de venta.');
    if (q('SELECT 1 FROM productos WHERE nombre = ? AND id <> ?', [$datos['nombre'], $id])->fetch()) throw new ErrorApi('Ya existe «' . $datos['nombre'] . '». Búscalo también entre los archivados.');
    if ($datos['codigo'] !== '' && q('SELECT 1 FROM productos WHERE codigo = ? AND id <> ?', [$datos['codigo'], $id])->fetch()) throw new ErrorApi('El código ' . $datos['codigo'] . ' ya lo usa otro producto.');
    if ($id !== '') {
        existe('productos', $id, 'No se encontró el producto.');
        actualizar('productos', $id, $datos);
        return ['id' => $id];
    }
    $inicial = positivo($d, 'stock', 'Stock');
    $id = uuid();
    enTransaccion(function () use ($yo, $id, $datos, $inicial) {
        insertar('productos', ['id' => $id, 'creado' => ahora()] + $datos);
        if ($inicial > 0) moverStock($yo, $id, 'inicial', $inicial, 'Stock inicial');
    });
    return ['id' => $id];
}

function a_producto_archivar(array $d): bool
{
    requiere('admin');
    q('UPDATE productos SET activo = ? WHERE id = ?', [empty($d['activo']) ? 0 : 1, t($d, 'id', 36)]);
    return true;
}

function a_movimientos(array $d): array
{
    requiere('admin');
    return filas(q('SELECT f, tipo, cantidad, stock, motivo, usuario FROM movimientos WHERE producto_id = ? ORDER BY id DESC LIMIT 100', [t($d, 'producto_id', 36)])->fetchAll());
}

/** Entrada (compra), salida (merma, uso propio) o conteo (stock real encontrado). */
function a_movimiento_crear(array $d): bool
{
    $yo = requiere('admin');
    $tipo = uno_de(t($d, 'tipo', 20), ['entrada', 'salida', 'conteo'], 'tipo');
    $id = t($d, 'producto_id', 36);
    $cant = positivo($d, 'cantidad', 'Cantidad');
    if ($tipo !== 'conteo' && $cant <= 0) throw new ErrorApi('Escribe una cantidad mayor a cero.');
    $motivo = t($d, 'motivo');
    if ($tipo === 'salida' && $motivo === '') throw new ErrorApi('Indica el motivo de la salida.');
    $costo = $tipo === 'entrada' ? positivo($d, 'costo', 'Costo') : 0.0;
    $gasto = $costo > 0 && !empty($d['gasto']);
    $metodo = $gasto ? uno_de(t($d, 'metodo', 20), METODOS, 'método de pago') : '';
    enTransaccion(function () use ($yo, $tipo, $id, $cant, $motivo, $costo, $gasto, $metodo) {
        $p = q('SELECT nombre, stock FROM productos WHERE id = ? FOR UPDATE', [$id])->fetch() ?: throw new ErrorApi('No se encontró el producto.', 404);
        $cambio = ['entrada' => $cant, 'salida' => -$cant, 'conteo' => round($cant - (float) $p['stock'], 2)][$tipo];
        if ($costo > 0) q('UPDATE productos SET costo = ? WHERE id = ?', [$costo, $id]);
        moverStock($yo, $id, $tipo, $cambio, $motivo);
        if ($gasto) {
            insertar('gastos', ['id' => uuid(), 'f' => hoy(), 'categoria' => 'mercaderia', 'descripcion' => mb_substr('Compra: ' . (float) $cant . ' x ' . $p['nombre'], 0, 255),
                'monto' => round($cant * $costo, 2), 'metodo' => $metodo, 'comprobante' => mb_substr($motivo, 0, 80), 'usuario' => $yo['nombre'], 'creado' => ahora()]);
        }
    });
    return true;
}

// ---------- ventas ----------

const SQL_VENTAS = 'SELECT v.id, v.num, v.f, v.cliente_id, c.nombre AS cliente, c.telefono AS cliente_telefono, c.documento AS cliente_documento, v.subtotal, v.descuento, v.total, v.costo,
    v.metodo, v.nota, v.usuario, v.anulada, v.anulada_por, v.anulada_motivo FROM ventas v LEFT JOIN clientes c ON c.id = v.cliente_id';

function ventaCompleta(string $id, array $yo): array
{
    $v = q(SQL_VENTAS . ' WHERE v.id = ?', [$id])->fetch() ?: throw new ErrorApi('No se encontró la venta.', 404);
    $items = filas(q('SELECT producto_id, descripcion, detalle, categoria, cantidad, precio, costo, importe FROM venta_items WHERE venta_id = ? ORDER BY id', [$id])->fetchAll());
    return sinCosto(filas([$v]), $yo)[0] + ['items' => sinCosto($items, $yo)];
}

/** El administrador ve cualquier periodo; el vendedor, solo sus ventas de hoy. */
function a_ventas(array $d): array
{
    $yo = requiere();
    if ($yo['rol'] === 'admin') {
        [$desde, $hasta] = rangoPedido($d);
        $l = q(SQL_VENTAS . ' WHERE v.f >= ? AND v.f < ? ORDER BY v.f DESC, v.num DESC', [$desde, sumarDias($hasta, 1)]);
    } else {
        $l = q(SQL_VENTAS . ' WHERE v.f >= ? AND v.f < ? AND v.usuario_id = ? ORDER BY v.f DESC, v.num DESC', [hoy(), sumarDias(hoy(), 1), $yo['id']]);
    }
    return sinCosto(filas($l->fetchAll()), $yo);
}

function a_venta(array $d): array
{
    $yo = requiere();
    $v = ventaCompleta(t($d, 'id', 36), $yo);
    if ($yo['rol'] !== 'admin' && !q('SELECT 1 FROM ventas WHERE id = ? AND usuario_id = ? AND f >= ?', [$v['id'], $yo['id'], hoy()])->fetch()) throw new ErrorApi('No se encontró la venta.', 404);
    return $v;
}

function a_venta_crear(array $d): array
{
    $yo = requiere();
    $id = t($d, 'id', 36);
    if (!preg_match('/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/', $id)) throw new ErrorApi('Venta no válida. Recarga la página.');
    $pedido = $d['items'] ?? null;
    if (!is_array($pedido) || !$pedido) throw new ErrorApi('Agrega al menos un producto.');
    if (count($pedido) > 200) throw new ErrorApi('La venta tiene demasiados productos.');
    $metodo = uno_de(t($d, 'metodo', 20), METODOS, 'método de pago');
    $descuento = positivo($d, 'descuento', 'Descuento');
    $cliente = t($d, 'cliente_id', 36) ?: null;
    if ($cliente) existe('clientes', $cliente, 'No se encontró el cliente.');
    $f = ahora();
    if ($yo['rol'] === 'admin' && t($d, 'f', 10) !== '' && ($dia = fecha($d, 'f')) !== hoy()) {
        if ($dia > hoy()) throw new ErrorApi('La fecha de la venta no puede ser futura.');
        $f = $dia . ' 12:00:00';
    }

    return enTransaccion(function () use ($yo, $id, $pedido, $metodo, $descuento, $cliente, $f, $d) {
        q('SELECT id FROM negocio WHERE id = 1 FOR UPDATE'); // una venta a la vez: numeración sin saltos ni repetidos
        $previa = q('SELECT usuario_id FROM ventas WHERE id = ?', [$id])->fetchColumn();
        if ($previa !== false) {
            if ($previa !== $yo['id']) throw new ErrorApi('Venta no válida. Recarga la página.');
            return ventaCompleta($id, $yo); // reenvío por mala conexión
        }

        $items = [];
        $subtotal = $costo = 0.0;
        foreach ($pedido as $x) {
            if (!is_array($x)) throw new ErrorApi('Producto no válido.');
            $cant = entero($x, 'cantidad', 'Cantidad');
            if ($cant <= 0) throw new ErrorApi('Cada producto necesita una cantidad mayor a cero.');
            $precio = positivo($x, 'precio', 'Precio');
            $importe = round($cant * $precio, 2);
            $detalle = '';
            $pid = t($x, 'producto_id', 36) ?: null;
            if ($pid) {
                $p = q('SELECT nombre, categoria, precio, costo, paquetes FROM productos WHERE id = ? AND activo = 1', [$pid])->fetch() ?: throw new ErrorApi('Un producto de la venta ya no está disponible. Quítalo y búscalo otra vez.');
                if (!empty($x['paquete'])) { // $cant es el número de paquetes; al stock y al costo van todas las unidades, también las de regalo
                    [$k] = paquetesPedidos(['paquetes' => [$x['paquete']]]);
                    if (!in_array($k, json_decode($p['paquetes'], true) ?: [])) throw new ErrorApi('El paquete de «' . $p['nombre'] . '» cambió. Quítalo y agrégalo otra vez.');
                    $importe = round($cant * $k['precio'], 2);
                    $detalle = ($cant > 1 ? "$cant paquetes" : 'Paquete') . " de {$k['cant']}" . ($k['gratis'] ? " + {$k['gratis']} gratis" : '');
                    $cant *= $k['cant'] + $k['gratis'];
                    $precio = round($importe / $cant, 2);
                } elseif ($yo['rol'] !== 'admin') { // solo el administrador cambia precios al vender
                    $precio = (float) $p['precio'];
                    $importe = round($cant * $precio, 2);
                }
                $it = ['descripcion' => $p['nombre'], 'categoria' => $p['categoria'], 'costo' => (float) $p['costo']];
            } else {
                $it = ['descripcion' => t($x, 'descripcion', 200), 'categoria' => 'Otros', 'costo' => 0.0];
                if ($it['descripcion'] === '' || $precio <= 0) throw new ErrorApi('El artículo suelto necesita nombre y precio.');
            }
            $it += ['venta_id' => $id, 'producto_id' => $pid, 'detalle' => $detalle, 'cantidad' => $cant, 'precio' => $precio, 'importe' => $importe];
            $subtotal += $it['importe'];
            $costo += round($cant * $it['costo'], 2);
            $items[] = $it;
        }
        $subtotal = round($subtotal, 2);
        if ($descuento > $subtotal) throw new ErrorApi('El descuento no puede ser mayor que el total.');
        $num = 1 + (int) q('SELECT MAX(num) FROM ventas')->fetchColumn();
        insertar('ventas', ['id' => $id, 'num' => $num, 'f' => $f, 'cliente_id' => $cliente, 'subtotal' => $subtotal, 'descuento' => $descuento, 'total' => round($subtotal - $descuento, 2),
            'costo' => round($costo, 2), 'metodo' => $metodo, 'nota' => t($d, 'nota'), 'usuario_id' => $yo['id'], 'usuario' => $yo['nombre']]);
        foreach ($items as $it) {
            insertar('venta_items', $it);
            if ($it['producto_id']) moverStock($yo, $it['producto_id'], 'venta', (float) -$it['cantidad'], codigoVenta($num), $id);
        }
        return ventaCompleta($id, $yo);
    });
}

function codigoVenta(int $num): string { return 'V-' . str_pad((string) $num, 5, '0', STR_PAD_LEFT); }

/** Anular conserva la venta en el historial, la saca de las cifras y devuelve los productos al stock. */
function a_venta_anular(array $d): bool
{
    $yo = requiere('admin');
    $id = t($d, 'id', 36);
    $motivo = t($d, 'motivo');
    if ($motivo === '') throw new ErrorApi('Indica el motivo de la anulación.');
    enTransaccion(function () use ($yo, $id, $motivo) {
        $v = q('SELECT num, anulada FROM ventas WHERE id = ? FOR UPDATE', [$id])->fetch() ?: throw new ErrorApi('No se encontró la venta.', 404);
        if ($v['anulada']) throw new ErrorApi('Esta venta ya estaba anulada.');
        actualizar('ventas', $id, ['anulada' => ahora(), 'anulada_por' => $yo['nombre'], 'anulada_motivo' => $motivo]);
        foreach (q('SELECT producto_id, cantidad FROM venta_items WHERE venta_id = ? AND producto_id IS NOT NULL', [$id])->fetchAll() as $it) {
            moverStock($yo, $it['producto_id'], 'anulacion', (float) $it['cantidad'], 'Anulación de ' . codigoVenta((int) $v['num']), $id);
        }
    });
    return true;
}

// ---------- clientes ----------

/** Lo comprado por cada cliente (solo lo ve el administrador) no cuenta las ventas anuladas. */
function a_clientes(array $d): array
{
    $yo = requiere();
    if ($yo['rol'] !== 'admin') return filas(q('SELECT id, nombre, telefono, documento, direccion, notas, activo FROM clientes WHERE activo = 1 ORDER BY nombre')->fetchAll());
    return filas(q('SELECT c.id, c.nombre, c.telefono, c.documento, c.direccion, c.notas, c.activo, COUNT(v.id) AS compras, COALESCE(SUM(v.total), 0) AS compras_total, MAX(v.f) AS ultima
        FROM clientes c LEFT JOIN ventas v ON v.cliente_id = c.id AND v.anulada IS NULL GROUP BY c.id ORDER BY c.nombre')->fetchAll());
}

function a_cliente_guardar(array $d): array
{
    requiere();
    $id = t($d, 'id', 36);
    $datos = ['nombre' => t($d, 'nombre', 160), 'telefono' => t($d, 'telefono', 40), 'documento' => t($d, 'documento', 20), 'direccion' => t($d, 'direccion'), 'notas' => t($d, 'notas', 500)];
    if (mb_strlen($datos['nombre']) < 2) throw new ErrorApi('Escribe el nombre del cliente.');
    if ($datos['documento'] !== '' && ($otro = q('SELECT nombre FROM clientes WHERE documento = ? AND id <> ?', [$datos['documento'], $id])->fetchColumn())) throw new ErrorApi("Ese documento ya pertenece a $otro.");
    if ($id !== '') {
        existe('clientes', $id, 'No se encontró el cliente.');
        actualizar('clientes', $id, $datos);
    } else {
        $id = uuid();
        insertar('clientes', ['id' => $id, 'creado' => ahora()] + $datos);
    }
    return ['id' => $id] + $datos;
}

function a_cliente_archivar(array $d): bool
{
    requiere('admin');
    q('UPDATE clientes SET activo = ? WHERE id = ?', [empty($d['activo']) ? 0 : 1, t($d, 'id', 36)]);
    return true;
}

function a_cliente_compras(array $d): array
{
    requiere('admin');
    return filas(q(SQL_VENTAS . ' WHERE v.cliente_id = ? ORDER BY v.f DESC LIMIT 100', [t($d, 'id', 36)])->fetchAll());
}

// ---------- gastos ----------

function a_gastos(array $d): array
{
    requiere('admin');
    [$desde, $hasta] = rangoPedido($d);
    return filas(q('SELECT id, f, categoria, descripcion, monto, metodo, comprobante, usuario FROM gastos WHERE f BETWEEN ? AND ? ORDER BY f DESC, creado DESC', [$desde, $hasta])->fetchAll());
}

function a_gasto_guardar(array $d): bool
{
    $yo = requiere('admin');
    $id = t($d, 'id', 36);
    $datos = ['f' => fecha($d, 'f', hoy()), 'categoria' => uno_de(t($d, 'categoria', 20), CATEGORIAS_GASTO, 'categoría'), 'descripcion' => t($d, 'descripcion'),
        'monto' => positivo($d, 'monto', 'Monto'), 'metodo' => uno_de(t($d, 'metodo', 20), METODOS, 'método de pago'), 'comprobante' => t($d, 'comprobante', 80)];
    if ($datos['f'] > hoy()) throw new ErrorApi('La fecha del gasto no puede ser futura.');
    if ($datos['monto'] <= 0) throw new ErrorApi('Escribe un monto mayor a cero.');
    if ($datos['descripcion'] === '') throw new ErrorApi('Describe el gasto.');
    if ($id !== '') {
        existe('gastos', $id, 'No se encontró el gasto.');
        actualizar('gastos', $id, $datos);
    } else {
        insertar('gastos', ['id' => uuid(), 'usuario' => $yo['nombre'], 'creado' => ahora()] + $datos);
    }
    return true;
}

function a_gasto_eliminar(array $d): bool
{
    requiere('admin');
    q('DELETE FROM gastos WHERE id = ?', [t($d, 'id', 36)]);
    return true;
}
