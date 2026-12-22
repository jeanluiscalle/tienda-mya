# Tienda M&A: sistema de administración

Next.js (exportación estática) + API en PHP 8 + MySQL. Funciona en un hosting compartido como Hostinger.

## Módulos
Resumen general, Vender, Ventas e ingresos, Gastos, Inventario, Clientes, Reportes (Excel y PDF) y Ajustes.
Roles: **administrador** (todo) y **vendedor** (vender, sus ventas del día y clientes; no ve costos ni utilidad).

## Cómo se calcula
- Utilidad bruta = ventas - costo de lo vendido. El costo queda fijado al momento de vender.
- Utilidad neta = utilidad bruta - gastos. La compra de mercadería se informa aparte, porque se descuenta al venderla.
- Semanas de lunes a domingo. Quincenas del 1 al 15 y del 16 a fin de mes. Hora de Lima.
- Anular una venta la saca de los totales y devuelve el stock.

## Desarrollo
```
npm install
npm run build        # genera out/
MYA_CONFIG=/ruta/mya-config.php php -S 127.0.0.1:8080 -t out
MYA_CONFIG=/ruta/mya_prueba.php php pruebas/api.php   # la base debe terminar en _prueba
```

## Publicar
1. Crear una base MySQL.
2. Copiar `public/api/config.ejemplo.php` como `mya-config.php` **fuera** de `public_html` y completar los datos.
3. Subir el contenido de `out/` a `public_html`.
4. Poner una `instalar_clave` temporal, abrir `/api/instalar.php`, crear el administrador y volver a dejarla vacía.

## Demostración
Con `'demo' => true` en la configuración, el sistema abre sin pedir contraseña, muestra datos de ejemplo y los restablece cada día.
Los datos del negocio y las personas no se pueden cambiar. `herramientas/demo.php` hace lo mismo desde la consola.
**Nunca actives `demo` en una base con datos reales: los borra.**
Para uso real: crear una base nueva y vacía, y dejar `'demo' => false`.

## Ramas
- `main`: código fuente.
- `publicado`: contenido de `out/`. Hostinger lo publica en tiendamya.stcperu.com con cada push.
