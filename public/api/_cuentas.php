<?php
// Ingreso, usuarios y datos del negocio.
declare(strict_types=1);

if (!defined('MYA_API')) { http_response_code(404); exit; }

function validarClave(string $clave): string
{
    if (mb_strlen($clave) < 8) throw new ErrorApi('La contraseña debe tener al menos 8 caracteres.');
    if (strlen($clave) > 72) throw new ErrorApi('La contraseña es demasiado larga.');
    return $clave;
}

function validarEmail(string $email): string
{
    $email = mb_strtolower(trim($email));
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) throw new ErrorApi('Escribe un correo válido.');
    return $email;
}

function publico(array $u): array
{
    return ['id' => $u['id'], 'nombre' => $u['nombre'], 'email' => $u['email'], 'rol' => $u['rol'], 'activo' => (int) $u['activo']];
}

/** La demostración está abierta a cualquiera: estos cambios afectarían a todos los que la visitan. */
function noEnDemo(): void
{
    if (config()['demo']) throw new ErrorApi('En la demostración esto no se puede cambiar. En tu sistema sí podrás.', 403);
}

function a_sesion(array $d): array
{
    if (config()['demo']) abrirDemo();
    $u = yo();
    return ['usuario' => $u ? publico($u) : null, 'negocio' => $u ? q('SELECT nombre, ruc, telefono, direccion, mensaje FROM negocio WHERE id = 1')->fetch() : null, 'hoy' => hoy(), 'demo' => (bool) config()['demo']];
}

function a_entrar(array $d): array
{
    $email = validarEmail(t($d, 'email', 190));
    $clave = is_string($d['clave'] ?? null) ? $d['clave'] : '';
    $k1 = 'login:' . $email;
    $k2 = 'login-ip:' . ($_SERVER['REMOTE_ADDR'] ?? '');
    if (demasiadosIntentos($k1, 8, 15) || demasiadosIntentos($k2, 30, 15)) throw new ErrorApi('Demasiados intentos. Espera 15 minutos e inténtalo otra vez.', 429);
    $u = q('SELECT * FROM usuarios WHERE email = ? AND activo = 1', [$email])->fetch();
    if (!$u || !password_verify($clave, $u['clave'])) {
        anotarIntento($k1);
        anotarIntento($k2);
        throw new ErrorApi('Correo o contraseña incorrectos.', 401);
    }
    session_regenerate_id(true);
    $_SESSION['uid'] = $u['id'];
    $_SESSION['h'] = huella($u['clave']);
    return a_sesion([]);
}

function a_salir(array $d): bool
{
    $_SESSION = [];
    session_destroy();
    return true;
}

function a_clave_cambiar(array $d): bool
{
    $u = requiere();
    noEnDemo();
    if (demasiadosIntentos('clave:' . $u['id'], 8, 15)) throw new ErrorApi('Demasiados intentos. Espera 15 minutos.', 429);
    if (!password_verify(is_string($d['actual'] ?? null) ? $d['actual'] : '', $u['clave'])) {
        anotarIntento('clave:' . $u['id']);
        throw new ErrorApi('La contraseña actual no es correcta.');
    }
    $h = password_hash(validarClave(is_string($d['nueva'] ?? null) ? $d['nueva'] : ''), PASSWORD_DEFAULT);
    actualizar('usuarios', $u['id'], ['clave' => $h]);
    $_SESSION['h'] = huella($h);
    return true;
}

function a_usuarios(array $d): array
{
    requiere('admin');
    return array_map(publico(...), q('SELECT * FROM usuarios ORDER BY activo DESC, nombre')->fetchAll());
}

function a_usuario_guardar(array $d): bool
{
    $yo = requiere('admin');
    noEnDemo();
    $id = t($d, 'id', 36);
    $nombre = t($d, 'nombre', 120);
    if (mb_strlen($nombre) < 2) throw new ErrorApi('Escribe el nombre.');
    $datos = ['nombre' => $nombre, 'email' => validarEmail(t($d, 'email', 190)), 'rol' => uno_de(t($d, 'rol', 20), ROLES, 'rol'), 'activo' => empty($d['activo']) ? 0 : 1];
    if (q('SELECT 1 FROM usuarios WHERE email = ? AND id <> ?', [$datos['email'], $id])->fetch()) throw new ErrorApi('Ese correo ya lo usa otra persona.');
    $clave = is_string($d['clave'] ?? null) ? $d['clave'] : '';
    if ($clave !== '' || $id === '') $datos['clave'] = password_hash(validarClave($clave), PASSWORD_DEFAULT);
    if ($id === '') {
        insertar('usuarios', ['id' => uuid(), 'creado' => ahora()] + $datos);
        return true;
    }
    existe('usuarios', $id, 'No se encontró a la persona.');
    if ($id === $yo['id'] && ($datos['rol'] !== 'admin' || !$datos['activo'])) throw new ErrorApi('No puedes quitarte tu propio acceso de administrador.');
    actualizar('usuarios', $id, $datos);
    if ($id === $yo['id'] && isset($datos['clave'])) $_SESSION['h'] = huella($datos['clave']);
    return true;
}

function a_negocio_guardar(array $d): bool
{
    requiere('admin');
    noEnDemo();
    $nombre = t($d, 'nombre', 160);
    if ($nombre === '') throw new ErrorApi('Escribe el nombre del negocio.');
    actualizar('negocio', '1', ['nombre' => $nombre, 'ruc' => t($d, 'ruc', 20), 'telefono' => t($d, 'telefono', 60), 'direccion' => t($d, 'direccion'), 'mensaje' => t($d, 'mensaje')]);
    return true;
}
