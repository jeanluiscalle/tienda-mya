<?php
// Prueba la API completa por HTTP contra una base vacía de pruebas (la borra al empezar).
// Uso: MYA_CONFIG=/ruta/config-de-prueba.php php pruebas/api.php   (la base debe llamarse «…_prueba»)
declare(strict_types=1);

$cfg = getenv('MYA_CONFIG') ?: exit("Falta MYA_CONFIG.\n");
$c = require $cfg;
if (!str_ends_with($c['db_name'], '_prueba')) exit("Por seguridad, la base de pruebas debe terminar en «_prueba».\n");
$pdo = new PDO("mysql:host={$c['db_host']};port={$c['db_port']};dbname={$c['db_name']};charset=utf8mb4", $c['db_user'], $c['db_pass']);
$pdo->exec('SET FOREIGN_KEY_CHECKS = 0');
foreach ($pdo->query('SHOW TABLES')->fetchAll(PDO::FETCH_COLUMN) as $t) $pdo->exec("DROP TABLE `$t`");

$puerto = 8099;
$srv = proc_open([PHP_BINARY, '-S', "127.0.0.1:$puerto", '-t', __DIR__ . '/../public'], [1 => ['file', '/dev/null', 'w'], 2 => ['file', '/tmp/mya-prueba.log', 'w']], $tubos, null, ['MYA_CONFIG' => $cfg, 'PATH' => getenv('PATH'), 'PHP_CLI_SERVER_WORKERS' => '4']);
register_shutdown_function(fn () => proc_terminate($srv));
usleep(600000);

final class Navegador
{
    private CurlHandle $h;
    public function __construct() { $this->h = curl_init(); curl_setopt_array($this->h, [CURLOPT_COOKIEFILE => '', CURLOPT_RETURNTRANSFER => true, CURLOPT_PROXY => '']); }
    public function __invoke(string $a, array $d = [], array $cab = ['X-MYA: 1']): array
    {
        global $puerto;
        curl_setopt_array($this->h, [CURLOPT_URL => "http://127.0.0.1:$puerto/api/index.php?a=$a", CURLOPT_POST => true, CURLOPT_POSTFIELDS => json_encode($d ?: new stdClass()), CURLOPT_HTTPHEADER => ['Content-Type: application/json', ...$cab]]);
        $r = json_decode((string) curl_exec($this->h), true) ?? [];
        return [curl_getinfo($this->h, CURLINFO_RESPONSE_CODE), $r['data'] ?? null, $r['error'] ?? ''];
    }
    public function formulario(string $ruta, array $d): string
    {
        global $puerto;
        curl_setopt_array($this->h, [CURLOPT_URL => "http://127.0.0.1:$puerto$ruta", CURLOPT_POST => true, CURLOPT_POSTFIELDS => http_build_query($d), CURLOPT_HTTPHEADER => []]);
        return (string) curl_exec($this->h);
    }
}
$bien = $mal = 0;
function es(string $que, mixed $sale, mixed $debe): void
{
    global $bien, $mal;
    if ($sale == $debe) { $bien++; return; }
    $mal++;
    echo "FALLA  $que\n   sale: " . json_encode($sale, JSON_UNESCAPED_UNICODE) . "\n   debe: " . json_encode($debe, JSON_UNESCAPED_UNICODE) . "\n";
}
function id(): string { return sprintf('%08x-0000-4000-8000-%012x', mt_rand(), mt_rand()); }
date_default_timezone_set('America/Lima');
$hoy = date('Y-m-d');

// instalación e ingreso
$a = new Navegador();
es('instalador rechaza clave mala', str_contains($a->formulario('/api/instalar.php', ['instalar' => 'otra-clave', 'nombre' => 'X', 'email' => 'a@b.pe', 'clave' => 'secreta-123']), 'no es correcta'), true);
es('instala', str_contains($a->formulario('/api/instalar.php', ['instalar' => $c['instalar_clave'], 'nombre' => 'Dueña', 'email' => 'Admin@Tienda.pe', 'clave' => 'secreta-123']), 'Instalación lista'), true);
es('sin sesión no entra', $a('productos')[0], 401);
es('clave mala', $a('entrar', ['email' => 'admin@tienda.pe', 'clave' => 'nada'])[0], 401);
es('sin cabecera CSRF', $a('sesion', [], [])[0], 403);
es('entra', $a('entrar', ['email' => 'admin@tienda.pe', 'clave' => 'secreta-123'])[1]['usuario']['rol'] ?? '', 'admin');
es('acción interna no expuesta', $a('../_nucleo')[0], 404);

// catálogo
$paq = [['cant' => 3, 'gratis' => 0, 'precio' => 10], ['cant' => 6, 'gratis' => 1, 'precio' => 20]];
$pin = $a('producto_guardar', ['nombre' => 'Pin', 'categoria' => 'Pines para Crocs', 'precio' => 4, 'costo' => 1, 'stock' => 100, 'stock_min' => 10, 'paquetes' => $paq])[1]['id'];
$gorra = $a('producto_guardar', ['nombre' => 'Gorra', 'codigo' => 'G1', 'categoria' => 'Gorras', 'precio' => 35, 'costo' => 17.5, 'stock' => 3, 'stock_min' => 2])[1]['id'];
es('nombre repetido', $a('producto_guardar', ['nombre' => 'gorra', 'categoria' => 'Gorras', 'precio' => 1])[0], 400);
es('código repetido', $a('producto_guardar', ['nombre' => 'Otra', 'codigo' => 'G1', 'categoria' => 'Gorras', 'precio' => 1])[0], 400);
es('precio negativo', $a('producto_guardar', ['nombre' => 'Mala', 'categoria' => 'Gorras', 'precio' => -5])[0], 400);
$stock = function (string $id) use ($a) { foreach ($a('productos')[1] as $p) if ($p['id'] === $id) return $p['stock']; return null; };

// ventas
$cli = $a('cliente_guardar', ['nombre' => 'Rosa', 'telefono' => '900000001'])[1]['id'];
$v1 = ['id' => id(), 'metodo' => 'Yape', 'cliente_id' => $cli, 'descuento' => 5, 'items' => [['producto_id' => $pin, 'cantidad' => 2, 'paquete' => $paq[1]], ['producto_id' => $gorra, 'cantidad' => 1, 'precio' => 35]]];
[, $r] = $a('venta_crear', $v1);
es('venta 1: total 2×20 + 35 − 5', $r['total'], 70);
es('venta 1: costo 14 pines + 1 gorra', $r['costo'], 31.5);
es('paquete descuenta también lo gratis', $stock($pin), 86);
es('reenvío no duplica', [$a('venta_crear', $v1)[1]['num'], $stock($pin), count($a('ventas', ['desde' => $hoy, 'hasta' => $hoy])[1])], [1, 86, 1]);
es('paquete inventado', $a('venta_crear', ['id' => id(), 'metodo' => 'Yape', 'items' => [['producto_id' => $pin, 'cantidad' => 1, 'paquete' => ['cant' => 50, 'gratis' => 0, 'precio' => 1]]]])[0], 400);
es('descuento mayor que el total', $a('venta_crear', ['id' => id(), 'metodo' => 'Yape', 'descuento' => 99, 'items' => [['producto_id' => $pin, 'cantidad' => 1, 'precio' => 4]]])[0], 400);
es('cantidad cero', $a('venta_crear', ['id' => id(), 'metodo' => 'Yape', 'items' => [['producto_id' => $pin, 'cantidad' => 0]]])[0], 400);
es('cantidad con decimales', $a('venta_crear', ['id' => id(), 'metodo' => 'Yape', 'items' => [['producto_id' => $pin, 'cantidad' => 1.5]]])[0], 400);
es('venta futura', $a('venta_crear', ['id' => id(), 'metodo' => 'Yape', 'f' => date('Y-m-d', strtotime('+2 days')), 'items' => [['producto_id' => $pin, 'cantidad' => 1, 'precio' => 4]]])[0], 400);
es('ventas fallidas no tocan stock', $stock($pin), 86);
$v2 = $a('venta_crear', ['id' => id(), 'metodo' => 'Efectivo', 'items' => [['descripcion' => 'Moño', 'cantidad' => 2, 'precio' => 3.5]]])[1];
es('artículo suelto', [$v2['total'], $v2['num'], $v2['cliente']], [7, 2, null]);
$v3 = $a('venta_crear', ['id' => id(), 'metodo' => 'Plin', 'cliente_id' => $cli, 'items' => [['producto_id' => $gorra, 'cantidad' => 5, 'precio' => 35]]])[1];
es('puede quedar en negativo', $stock($gorra), -3);

// anulación
es('anular pide motivo', $a('venta_anular', ['id' => $v3['id']])[0], 400);
es('anula', $a('venta_anular', ['id' => $v3['id'], 'motivo' => 'Prueba'])[0], 200);
es('no anula dos veces', $a('venta_anular', ['id' => $v3['id'], 'motivo' => 'Prueba'])[0], 400);
es('stock devuelto una vez', $stock($gorra), 2);

// inventario y gastos
es('entrada con gasto', $a('movimiento_crear', ['producto_id' => $gorra, 'tipo' => 'entrada', 'cantidad' => 10, 'costo' => 18, 'gasto' => true, 'metodo' => 'Yape'])[0], 200);
es('salida mayor al stock', $a('movimiento_crear', ['producto_id' => $gorra, 'tipo' => 'salida', 'cantidad' => 50, 'motivo' => 'x'])[0], 400);
$a('movimiento_crear', ['producto_id' => $gorra, 'tipo' => 'conteo', 'cantidad' => 11]);
es('conteo', $stock($gorra), 11);
es('gasto', $a('gasto_guardar', ['descripcion' => 'Bolsas', 'monto' => 12.3, 'categoria' => 'empaques', 'metodo' => 'Efectivo'])[0], 200);
es('gasto futuro', $a('gasto_guardar', ['f' => date('Y-m-d', strtotime('+3 days')), 'descripcion' => 'x', 'monto' => 1, 'categoria' => 'otros', 'metodo' => 'Yape'])[0], 400);

// cifras: ventas 77, costo 31.5, gastos 12.3, compras aparte 180, anulada fuera
foreach (['dia', 'semana', 'quincena', 'mes'] as $p) {
    $x = $a('resumen', ['periodo' => $p])[1];
    es("resumen por $p", array_intersect_key($x['actual'], ['n' => 0, 'ventas' => 0, 'costo' => 0, 'bruta' => 0, 'gastos' => 0, 'neta' => 0, 'compras' => 0, 'sin_costo' => 0]), ['n' => 2, 'ventas' => 77, 'costo' => 31.5, 'bruta' => 45.5, 'gastos' => 12.3, 'neta' => 33.2, 'compras' => 180, 'sin_costo' => 7]);
    $u = end($x['serie']);
    es("gráfico por $p coincide", [$u['ventas'], $u['gastos'], $u['neta'], $u['desde']], [77, 12.3, 33.2, $x['desde']]);
}
es('más vendido', [$x['productos'][0]['nombre'], $x['productos'][0]['cantidad']], ['Pin', 14]);
es('mejor cliente sin la anulada', [$x['clientes'][0]['nombre'], $x['clientes'][0]['total'], count($x['clientes'])], ['Rosa', 70, 1]);
$y = $a('reporte', ['desde' => date('Y-m-01'), 'hasta' => $hoy])[1];
es('reporte = resumen', $y['cifras'], $x['actual']);
es('detalle del reporte suma lo mismo', round(array_sum(array_column($y['detalle'], 'neta')), 2), 33.2);
es('fechas al revés', $a('reporte', ['desde' => $hoy, 'hasta' => '2020-01-01'])[0], 400);
$q = $a('resumen', ['periodo' => 'quincena', 'ref' => '2026-02-20'])[1];
es('quincena de febrero', [$q['desde'], $q['hasta'], $q['anterior']['desde'], $q['anterior']['hasta']], ['2026-02-16', '2026-02-28', '2026-02-01', '2026-02-15']);
$q = $a('resumen', ['periodo' => 'semana', 'ref' => '2026-11-01'])[1];
es('semana de lunes a domingo', [$q['desde'], $q['hasta']], ['2026-10-26', '2026-11-01']);

// vendedor
$a('usuario_guardar', ['nombre' => 'Vendedor', 'email' => 'v@tienda.pe', 'rol' => 'vendedor', 'clave' => 'vendedor-1', 'activo' => true]);
$v = new Navegador();
$v('entrar', ['email' => 'v@tienda.pe', 'clave' => 'vendedor-1']);
foreach (['resumen' => ['periodo' => 'mes'], 'reporte' => ['desde' => $hoy, 'hasta' => $hoy], 'gastos' => ['desde' => $hoy, 'hasta' => $hoy], 'usuarios' => [], 'producto_guardar' => [], 'movimiento_crear' => [], 'movimientos' => [], 'venta_anular' => ['id' => $v2['id'], 'motivo' => 'x'], 'cliente_compras' => ['id' => $cli], 'negocio_guardar' => ['nombre' => 'x']] as $ac => $d) es("vendedor sin permiso: $ac", $v($ac, $d)[0], 403);
es('vendedor no ve costos', array_filter($v('productos')[1], fn ($p) => isset($p['costo'])), []);
$w = $v('venta_crear', ['id' => id(), 'metodo' => 'Yape', 'items' => [['producto_id' => $gorra, 'cantidad' => 1, 'precio' => 1]]])[1];
es('vendedor no cambia precios ni ve costo', [$w['total'], isset($w['costo'])], [35, false]);
es('vendedor ve solo sus ventas', array_column($v('ventas')[1], 'num'), [4]);
es('vendedor no abre ventas ajenas', $v('venta', ['id' => $v2['id']])[0], 404);
$vid = array_values(array_filter($a('usuarios')[1], fn ($u) => $u['rol'] === 'vendedor'))[0]['id'];
$a('usuario_guardar', ['id' => $vid, 'nombre' => 'Vendedor', 'email' => 'v@tienda.pe', 'rol' => 'vendedor', 'activo' => false]);
es('sin acceso, la sesión se corta', $v('productos')[0], 401);
$yo = $a('sesion')[1]['usuario'];
es('el administrador no se quita su acceso', $a('usuario_guardar', ['id' => $yo['id'], 'nombre' => 'D', 'email' => $yo['email'], 'rol' => 'vendedor', 'activo' => true])[0], 400);
es('cambia contraseña y sigue dentro', [$a('clave_cambiar', ['actual' => 'secreta-123', 'nueva' => 'nueva-456'])[0], $a('productos')[0]], [200, 200]);

// ventas simultáneas: numeración sin repetidos y stock exacto
$antes = $stock($pin);
$m = curl_multi_init();
$hs = [];
for ($i = 0; $i < 12; $i++) {
    if ($i % 3 === 0) { // cuatro sesiones distintas, como cuatro cajas
        $l = curl_init("http://127.0.0.1:$puerto/api/index.php?a=entrar");
        curl_setopt_array($l, [CURLOPT_POSTFIELDS => json_encode(['email' => 'admin@tienda.pe', 'clave' => 'nueva-456']), CURLOPT_HTTPHEADER => ['X-MYA: 1'], CURLOPT_HEADER => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_PROXY => '']);
        preg_match_all('/mya_sesion=[^;]+/', (string) curl_exec($l), $g);
        $galleta = end($g[0]);
    }
    $h = curl_init("http://127.0.0.1:$puerto/api/index.php?a=venta_crear");
    curl_setopt_array($h, [CURLOPT_HTTPHEADER => ['X-MYA: 1'], CURLOPT_COOKIE => $galleta, CURLOPT_RETURNTRANSFER => true, CURLOPT_PROXY => '',
        CURLOPT_POSTFIELDS => json_encode(['id' => id(), 'metodo' => 'Yape', 'items' => [['producto_id' => $pin, 'cantidad' => 1, 'precio' => 4]]])]);
    curl_multi_add_handle($m, $h);
    $hs[] = $h;
}
do { curl_multi_exec($m, $vivos); curl_multi_select($m, 0.1); } while ($vivos);
es('12 ventas a la vez', array_unique(array_map(fn ($h) => curl_getinfo($h, CURLINFO_RESPONSE_CODE), $hs)), [200]);
es('stock exacto', $stock($pin), $antes - 12);
$nums = array_column($a('ventas', ['desde' => $hoy, 'hasta' => $hoy])[1], 'num');
sort($nums);
es('numeración corrida', $nums, range(1, 16));

for ($i = 0; $i < 9; $i++) $z = $a('entrar', ['email' => 'otra@tienda.pe', 'clave' => 'x']);
es('freno a intentos repetidos', $z[0], 429);
echo "$bien pruebas bien, $mal con falla.\n";
exit($mal ? 1 : 0);
