<?php
// Un solo uso: crea las tablas, la cuenta de demostración y los datos de ejemplo. Se borra solo al terminar.
// No hace nada si ya hay ventas o si la configuración no dice 'demo' => true.
declare(strict_types=1);
const MYA_API = true;
const MYA_CARGA = true;
$api = __DIR__ . '/api';
header('Content-Type: text/plain; charset=utf-8');
header('Cache-Control: no-store');
foreach (['_nucleo', '_cuentas', '_tienda', '_reportes'] as $f) require_once "$api/$f.php";
try {
    if (!config()['demo'] || strlen(config()['demo_hash'] ?? '') < 50) exit("Esta base no es de demostración.\n");
    $sql = preg_replace('/--.*$/m', '', (string) file_get_contents("$api/esquema.sql"));
    foreach (array_filter(array_map('trim', explode(';', $sql))) as $s) db()->exec($s);
    if (q('SELECT COUNT(*) FROM ventas')->fetchColumn() > 0) exit("Ya hay ventas registradas: no se cambió nada.\n");
    q("INSERT IGNORE INTO negocio (id, nombre, mensaje) VALUES (1, 'Tienda M&A', '¡Gracias por tu compra!')");
    q("INSERT INTO usuarios (id, nombre, email, clave, rol, activo, creado) VALUES (?, 'Demostración', 'demo@tiendamya.stcperu.com', ?, 'admin', 1, ?)
        ON DUPLICATE KEY UPDATE clave = VALUES(clave), activo = 1", [uuid(), (string) config()['demo_hash'], ahora()]);
    require "$api/_demo.php";
    foreach (["$api/_demo.php", __FILE__] as $f) if (!unlink($f)) echo 'Falta borrar ' . basename($f) . "\n";
} catch (Throwable $e) {
    error_log('[mya-carga] ' . $e);
    echo "No se pudo completar la carga. Revisa el registro de errores del hosting.\n";
}
