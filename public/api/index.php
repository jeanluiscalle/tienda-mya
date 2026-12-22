<?php
// API de Tienda M&A (PHP + MySQL). Todo llega aquí: POST /api/?a=<acción> con un cuerpo JSON.
declare(strict_types=1);

const MYA_API = true;
require __DIR__ . '/_nucleo.php';
require __DIR__ . '/_cuentas.php';
require __DIR__ . '/_tienda.php';
require __DIR__ . '/_reportes.php';
require __DIR__ . '/_demo.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

/** Cada acción X se atiende en la función a_X, que comprueba sus propios permisos. */
const ACCIONES = [
    'sesion', 'entrar', 'salir', 'clave_cambiar', 'usuarios', 'usuario_guardar', 'negocio_guardar',
    'productos', 'producto_guardar', 'producto_archivar', 'movimientos', 'movimiento_crear',
    'ventas', 'venta', 'venta_crear', 'venta_anular',
    'clientes', 'cliente_guardar', 'cliente_archivar', 'cliente_compras',
    'gastos', 'gasto_guardar', 'gasto_eliminar', 'resumen', 'reporte', 'demo_restablecer',
];

try {
    $accion = is_string($_GET['a'] ?? null) ? $_GET['a'] : '';
    if (!in_array($accion, ACCIONES, true)) throw new ErrorApi('Acción desconocida.', 404);
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') throw new ErrorApi('Método no permitido.', 405);
    // Un formulario de otro sitio no puede poner esta cabecera (protección CSRF).
    if (($_SERVER['HTTP_X_MYA'] ?? '') !== '1') throw new ErrorApi('Petición no permitida.', 403);
    $cuerpo = file_get_contents('php://input', length: 1024 * 1024 + 1) ?: '{}';
    if (strlen($cuerpo) > 1024 * 1024) throw new ErrorApi('La petición es demasiado grande.', 413);
    $datos = json_decode($cuerpo, true);
    if (!is_array($datos)) throw new ErrorApi('Datos no válidos.');
    iniciarSesion();
    echo json(['data' => ('a_' . $accion)($datos)]);
} catch (ErrorApi $e) {
    http_response_code($e->estado);
    echo json(['error' => $e->getMessage()]);
} catch (Throwable $e) {
    error_log('[mya-api] ' . $e);
    http_response_code(500);
    echo json(['error' => 'Ocurrió un error en el servidor. Inténtalo otra vez.']);
}
