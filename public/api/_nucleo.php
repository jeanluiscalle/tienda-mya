<?php
// Núcleo de la API: configuración, base de datos, sesión, fechas y utilidades.
declare(strict_types=1);

if (!defined('MYA_API')) { http_response_code(404); exit; }

date_default_timezone_set('America/Lima');

const METODOS = ['Efectivo', 'Yape', 'Plin', 'Tarjeta', 'Transferencia'];
const ROLES = ['admin', 'vendedor'];
const CATEGORIAS = ['Regalos', 'Souvenirs', 'Pines para Crocs', 'Gorras', 'Peluches y llaveros', 'Bisutería y accesorios', 'Juguetería', 'Librería', 'Ropa', 'Otros'];
const CATEGORIAS_GASTO = ['mercaderia', 'alquiler', 'personal', 'servicios', 'transporte', 'publicidad', 'empaques', 'impuestos', 'otros'];
const MAX_NUMERO = 999999;

final class ErrorApi extends Exception
{
    public function __construct(string $mensaje, public readonly int $estado = 400)
    {
        parent::__construct($mensaje);
    }
}

/** La configuración vive fuera de public_html para que nunca se pueda descargar. */
function config(): array
{
    static $c = null;
    if ($c !== null) return $c;
    foreach (array_filter([getenv('MYA_CONFIG') ?: null, dirname(__DIR__, 2) . '/mya-config.php']) as $r) {
        if (is_file($r)) { $c = require $r; break; }
    }
    if (!is_array($c)) throw new ErrorApi('Falta el archivo de configuración del sistema (mya-config.php).', 500);
    $c += ['db_host' => '127.0.0.1', 'db_port' => 3306, 'db_name' => '', 'db_user' => '', 'db_pass' => '', 'instalar_clave' => '', 'cookie_segura' => true, 'demo' => false];
    return $c;
}

function db(): PDO
{
    static $pdo = null;
    if ($pdo) return $pdo;
    $c = config();
    try {
        $pdo = new PDO(
            sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $c['db_host'], (int) $c['db_port'], $c['db_name']),
            $c['db_user'], $c['db_pass'],
            [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC, PDO::ATTR_EMULATE_PREPARES => false],
        );
    } catch (PDOException) {
        throw new ErrorApi('No se pudo conectar con la base de datos.', 503);
    }
    $pdo->exec("SET time_zone = '-05:00'");
    return $pdo;
}

function q(string $sql, array $p = []): PDOStatement
{
    $s = db()->prepare($sql);
    $s->execute($p);
    return $s;
}

function insertar(string $tabla, array $datos): void
{
    q("INSERT INTO $tabla (" . implode(', ', array_keys($datos)) . ') VALUES (' . implode(', ', array_fill(0, count($datos), '?')) . ')', array_values($datos));
}

function actualizar(string $tabla, string $id, array $datos): void
{
    q("UPDATE $tabla SET " . implode(', ', array_map(fn ($k) => "$k = ?", array_keys($datos))) . ' WHERE id = ?', [...array_values($datos), $id]);
}

/** Ejecuta $f completa o no deja ningún cambio. */
function enTransaccion(callable $f): mixed
{
    $pdo = db();
    $pdo->beginTransaction();
    try {
        $r = $f();
        $pdo->commit();
        return $r;
    } catch (Throwable $e) {
        $pdo->rollBack();
        throw $e;
    }
}

function uuid(): string
{
    $b = random_bytes(16);
    $b[6] = chr((ord($b[6]) & 0x0f) | 0x40);
    $b[8] = chr((ord($b[8]) & 0x3f) | 0x80);
    return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($b), 4));
}

function ahora(): string { return date('Y-m-d H:i:s'); }
function hoy(): string { return date('Y-m-d'); }

function sumarDias(string $f, int $n): string
{
    return (new DateTimeImmutable($f))->modify(($n >= 0 ? '+' : '') . $n . ' days')->format('Y-m-d');
}

const COLS_NUM = ['precio', 'costo', 'stock', 'stock_min', 'cantidad', 'importe', 'subtotal', 'descuento', 'total', 'monto', 'compras_total'];
const COLS_INT = ['num', 'activo', 'compras'];

/** Los DECIMAL de MySQL llegan como texto: se devuelven como números. */
function filas(array $l): array
{
    foreach ($l as &$r) {
        foreach ($r as $k => $v) {
            if ($v === null) continue;
            if (in_array($k, COLS_NUM, true)) $r[$k] = (float) $v;
            elseif (in_array($k, COLS_INT, true)) $r[$k] = (int) $v;
        }
    }
    return $l;
}

function json(mixed $v): string
{
    return json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
}

// ---------- lectura de datos de la petición ----------

function t(array $d, string $k, int $max = 255): string
{
    $v = $d[$k] ?? '';
    if (is_int($v) || is_float($v)) $v = (string) $v;
    if (!is_string($v)) throw new ErrorApi("Dato no válido: $k");
    return mb_substr(trim($v), 0, $max);
}

function positivo(array $d, string $k, string $nombre): float
{
    $v = $d[$k] ?? 0;
    if ($v === '' || $v === null) $v = 0;
    if (!is_numeric($v) || !is_finite((float) $v) || $v < 0 || $v > MAX_NUMERO) throw new ErrorApi("$nombre: escribe un número válido.");
    return round((float) $v, 2);
}

function entero(array $d, string $k, string $nombre): int
{
    $v = positivo($d, $k, $nombre);
    if ($v !== floor($v)) throw new ErrorApi("$nombre: escribe un número entero.");
    return (int) $v;
}

function fecha(array $d, string $k, ?string $defecto = null): string
{
    $v = t($d, $k, 10);
    if ($v === '' && $defecto !== null) return $defecto;
    $x = DateTimeImmutable::createFromFormat('!Y-m-d', $v);
    if (!$x || $x->format('Y-m-d') !== $v) throw new ErrorApi('Fecha no válida.');
    return $v;
}

/** [desde, hasta] de la petición, ambos incluidos. */
function rangoPedido(array $d): array
{
    $desde = fecha($d, 'desde');
    $hasta = fecha($d, 'hasta');
    if ($hasta < $desde) throw new ErrorApi('La fecha final debe ser igual o posterior a la inicial.');
    if (sumarDias($desde, 800) < $hasta) throw new ErrorApi('Elige un periodo de hasta dos años.');
    return [$desde, $hasta];
}

function uno_de(string $v, array $permitidos, string $campo): string
{
    if (!in_array($v, $permitidos, true)) throw new ErrorApi("Valor no válido: $campo");
    return $v;
}

function existe(string $tabla, string $id, string $mensaje): array
{
    return q("SELECT * FROM $tabla WHERE id = ?", [$id])->fetch() ?: throw new ErrorApi($mensaje, 404);
}

// ---------- sesión y permisos ----------

function iniciarSesion(): void
{
    $dura = 60 * 60 * 24 * 14;
    session_name('mya_sesion');
    ini_set('session.use_strict_mode', '1');
    ini_set('session.gc_maxlifetime', (string) $dura);
    session_set_cookie_params(['lifetime' => $dura, 'path' => '/', 'secure' => (bool) config()['cookie_segura'], 'httponly' => true, 'samesite' => 'Lax']);
    session_start();
}

/** La sesión deja de valer si se desactiva la cuenta o cambia su contraseña. */
function huella(string $claveHash): string { return hash('sha256', $claveHash); }

function yo(): ?array
{
    if (empty($_SESSION['uid'])) return null;
    $u = q('SELECT * FROM usuarios WHERE id = ? AND activo = 1', [$_SESSION['uid']])->fetch();
    if (!$u || !hash_equals(huella($u['clave']), (string) ($_SESSION['h'] ?? ''))) { $_SESSION = []; return null; }
    return $u;
}

function requiere(string ...$roles): array
{
    $u = yo() ?? throw new ErrorApi('Inicia sesión primero.', 401);
    if ($roles && !in_array($u['rol'], $roles, true)) throw new ErrorApi('No tienes permiso para esta acción.', 403);
    return $u;
}

function demasiadosIntentos(string $clave, int $max, int $minutos): bool
{
    q('DELETE FROM intentos WHERE f < NOW() - INTERVAL 1 DAY');
    return (int) q('SELECT COUNT(*) FROM intentos WHERE clave = ? AND f > NOW() - INTERVAL ? MINUTE', [$clave, $minutos])->fetchColumn() >= $max;
}

function anotarIntento(string $clave): void { q('INSERT INTO intentos (clave, f) VALUES (?, NOW())', [$clave]); }
