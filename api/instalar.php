<?php
// Instalador: crea las tablas y la cuenta del administrador. Solo funciona mientras «instalar_clave» tenga valor
// en mya-config.php. Repetirlo no borra datos: con el mismo correo, renueva la contraseña de ese administrador.
declare(strict_types=1);

const MYA_API = true;
require __DIR__ . '/_nucleo.php';
require __DIR__ . '/_cuentas.php';

header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-store');
header('X-Frame-Options: DENY');

$error = $listo = '';
$abierto = false;
try {
    $secreta = (string) config()['instalar_clave'];
    $abierto = strlen($secreta) >= 8;
    if ($abierto && ($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
        if (!hash_equals($secreta, t($_POST, 'instalar'))) { sleep(2); throw new ErrorApi('La clave de instalación no es correcta.'); }
        $nombre = t($_POST, 'nombre', 120) ?: throw new ErrorApi('Escribe tu nombre.');
        $email = validarEmail(t($_POST, 'email', 190));
        $hash = password_hash(validarClave((string) ($_POST['clave'] ?? '')), PASSWORD_DEFAULT);
        $sql = preg_replace('/--.*$/m', '', (string) file_get_contents(__DIR__ . '/esquema.sql'));
        foreach (array_filter(array_map('trim', explode(';', $sql))) as $s) db()->exec($s);
        q("INSERT IGNORE INTO negocio (id, nombre, mensaje) VALUES (1, 'Tienda M&A', '¡Gracias por tu compra!')");
        q("INSERT INTO usuarios (id, nombre, email, clave, rol, activo, creado) VALUES (?, ?, ?, ?, 'admin', 1, ?)
            ON DUPLICATE KEY UPDATE clave = VALUES(clave), rol = 'admin', activo = 1", [uuid(), $nombre, $email, $hash, ahora()]);
        $listo = 'Instalación lista. Deja vacía «instalar_clave» en mya-config.php y entra con tu correo.';
    }
} catch (ErrorApi $e) {
    $error = $e->getMessage();
} catch (Throwable $e) {
    error_log('[mya-instalar] ' . $e);
    $error = 'No se pudo completar la instalación. Revisa el registro de errores del hosting.';
}
?>
<!doctype html>
<html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>Instalar Tienda M&amp;A</title>
<style>body{font:16px/1.5 system-ui,sans-serif;max-width:440px;margin:8vh auto;padding:0 20px;color:#1f1b36}label{display:block;margin:14px 0 4px}input{width:100%;box-sizing:border-box;padding:11px;font:inherit;border:1px solid #8f8aad;border-radius:8px}button{margin-top:20px;padding:12px 20px;font:inherit;font-weight:600;border:0;border-radius:8px;background:#4a3f93;color:#fff}.e{color:#a32018}.l{color:#17653f}</style>
<h1>Instalar Tienda M&amp;A</h1>
<?php if ($error) echo '<p class="e">' . htmlspecialchars($error) . '</p>'; ?>
<?php if ($listo) { echo '<p class="l">' . htmlspecialchars($listo) . '</p><p><a href="/login/">Ir al sistema</a></p>'; } elseif ($abierto) { ?>
<form method="post" autocomplete="off">
<label for="i">Clave de instalación</label><input id="i" name="instalar" type="password" required>
<label for="n">Tu nombre</label><input id="n" name="nombre" required>
<label for="e">Correo del administrador</label><input id="e" name="email" type="email" required>
<label for="c">Contraseña (mínimo 8 caracteres)</label><input id="c" name="clave" type="password" minlength="8" autocomplete="new-password" required>
<button>Instalar</button></form>
<?php } elseif (!$error) { ?><p>El instalador está cerrado.</p><?php } ?>
</html>
