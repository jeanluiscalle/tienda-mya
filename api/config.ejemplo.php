<?php
// Copia este archivo como mya-config.php FUERA de public_html, en la carpeta que lo contiene
// (en Hostinger: /home/uXXXXXXX/domains/tiendamya.stcperu.com/mya-config.php). Nunca lo subas a GitHub.
return [
    'db_host' => '127.0.0.1',
    'db_port' => 3306,
    'db_name' => 'u000000000_mya',
    'db_user' => 'u000000000_mya',
    'db_pass' => 'CAMBIA-ESTA-CLAVE',
    // Clave para usar /api/instalar.php. Déjala vacía ('') al terminar de instalar.
    'instalar_clave' => '',
    // true en producción (HTTPS). false solo para probar en tu computadora sin HTTPS.
    'cookie_segura' => true,
    // true muestra el aviso «Demostración con datos de ejemplo»
    'demo' => false,
];
