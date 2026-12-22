<?php
// Restablece la demostración desde la consola. BORRA los datos; solo corre con 'demo' => true en la configuración.
// Uso: MYA_CONFIG=/ruta/mya-config.php php herramientas/demo.php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
const MYA_API = true;
foreach (['_nucleo', '_cuentas', '_tienda', '_reportes', '_demo'] as $f) require __DIR__ . "/../public/api/$f.php";
if (!config()['demo']) exit("Esta base no es de demostración: no se cambió nada.\n");
$dueno = q("SELECT * FROM usuarios WHERE rol = 'admin' AND activo = 1 ORDER BY creado LIMIT 1")->fetch() ?: exit("Primero instala el sistema.\n");
$_SESSION = ['uid' => $dueno['id'], 'h' => huella($dueno['clave'])];
cargarDemo();
foreach (['productos', 'clientes', 'ventas'] as $t) echo $t, ': ', q("SELECT COUNT(*) FROM $t")->fetchColumn(), "\n";
$c = cifras(date('Y-m-01'), date('Y-m-t'));
printf("Este mes: %d ventas, S/ %.2f, utilidad S/ %.2f\n", $c['n'], $c['ventas'], $c['neta']);
