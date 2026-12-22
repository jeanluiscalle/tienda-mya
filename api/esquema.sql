-- Tienda M&A · esquema MySQL / MariaDB. Fechas y horas en hora de Perú (UTC-5, sin horario de verano).

CREATE TABLE IF NOT EXISTS usuarios (
  id CHAR(36) NOT NULL PRIMARY KEY,
  nombre VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL,
  clave VARCHAR(255) NOT NULL,
  rol ENUM('admin','vendedor') NOT NULL,
  activo TINYINT(1) NOT NULL DEFAULT 1,
  creado DATETIME NOT NULL,
  UNIQUE KEY usuarios_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS intentos (
  id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  clave VARCHAR(255) NOT NULL,
  f DATETIME NOT NULL,
  KEY intentos_clave_f (clave, f)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Una sola fila (id = 1): datos del negocio que salen en la nota de venta
CREATE TABLE IF NOT EXISTS negocio (
  id TINYINT NOT NULL PRIMARY KEY,
  nombre VARCHAR(160) NOT NULL,
  ruc VARCHAR(20) NOT NULL DEFAULT '',
  telefono VARCHAR(60) NOT NULL DEFAULT '',
  direccion VARCHAR(255) NOT NULL DEFAULT '',
  mensaje VARCHAR(255) NOT NULL DEFAULT ''
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS clientes (
  id CHAR(36) NOT NULL PRIMARY KEY,
  nombre VARCHAR(160) NOT NULL,
  telefono VARCHAR(40) NOT NULL DEFAULT '',
  documento VARCHAR(20) NOT NULL DEFAULT '',
  direccion VARCHAR(255) NOT NULL DEFAULT '',
  notas VARCHAR(500) NOT NULL DEFAULT '',
  activo TINYINT(1) NOT NULL DEFAULT 1,
  creado DATETIME NOT NULL,
  KEY clientes_nombre (nombre)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS productos (
  id CHAR(36) NOT NULL PRIMARY KEY,
  codigo VARCHAR(60) NOT NULL DEFAULT '',
  nombre VARCHAR(200) NOT NULL,
  categoria VARCHAR(40) NOT NULL,
  precio DECIMAL(10,2) NOT NULL DEFAULT 0,
  costo DECIMAL(10,2) NOT NULL DEFAULT 0,      -- último costo de compra, solo lo ve el administrador
  paquetes VARCHAR(500) NOT NULL DEFAULT '[]', -- precios por paquete, JSON: [{cant, gratis, precio}]
  stock DECIMAL(12,2) NOT NULL DEFAULT 0,      -- suma de sus movimientos; negativo si se vendió sin registrar la entrada
  stock_min DECIMAL(12,2) NOT NULL DEFAULT 0,
  activo TINYINT(1) NOT NULL DEFAULT 1,
  creado DATETIME NOT NULL,
  KEY productos_nombre (nombre),
  KEY productos_codigo (codigo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ventas (
  id CHAR(36) NOT NULL PRIMARY KEY,            -- lo genera la pantalla: reenviar la misma venta no la duplica
  num INT NOT NULL,
  f DATETIME NOT NULL,
  cliente_id CHAR(36) NULL,                    -- NULL: público general
  subtotal DECIMAL(12,2) NOT NULL,
  descuento DECIMAL(12,2) NOT NULL DEFAULT 0,
  total DECIMAL(12,2) NOT NULL,
  costo DECIMAL(12,2) NOT NULL DEFAULT 0,      -- costo de lo vendido, congelado al momento de vender
  metodo ENUM('Efectivo','Yape','Plin','Tarjeta','Transferencia') NOT NULL,
  nota VARCHAR(255) NOT NULL DEFAULT '',
  usuario_id CHAR(36) NOT NULL,
  usuario VARCHAR(120) NOT NULL,
  anulada DATETIME NULL,
  anulada_por VARCHAR(120) NOT NULL DEFAULT '',
  anulada_motivo VARCHAR(255) NOT NULL DEFAULT '',
  UNIQUE KEY ventas_num (num),
  KEY ventas_f (f),
  KEY ventas_cliente (cliente_id, f),
  CONSTRAINT ventas_cliente_fk FOREIGN KEY (cliente_id) REFERENCES clientes(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS venta_items (
  id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  venta_id CHAR(36) NOT NULL,
  producto_id CHAR(36) NULL,                   -- NULL: artículo suelto, sin inventario
  descripcion VARCHAR(200) NOT NULL,
  detalle VARCHAR(80) NOT NULL DEFAULT '',      -- paquete aplicado, por ejemplo «2 paquetes de 6 + 1 gratis»
  categoria VARCHAR(40) NOT NULL,
  cantidad DECIMAL(10,2) NOT NULL,              -- unidades que salen del stock, incluidas las de regalo
  precio DECIMAL(10,2) NOT NULL,
  costo DECIMAL(10,2) NOT NULL DEFAULT 0,
  importe DECIMAL(12,2) NOT NULL,
  KEY venta_items_venta (venta_id),
  KEY venta_items_producto (producto_id),
  CONSTRAINT venta_items_venta_fk FOREIGN KEY (venta_id) REFERENCES ventas(id),
  CONSTRAINT venta_items_producto_fk FOREIGN KEY (producto_id) REFERENCES productos(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Cada cambio de stock. La cantidad lleva signo: positiva si entra, negativa si sale
CREATE TABLE IF NOT EXISTS movimientos (
  id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  producto_id CHAR(36) NOT NULL,
  venta_id CHAR(36) NULL,
  f DATETIME NOT NULL,
  tipo ENUM('inicial','entrada','salida','conteo','venta','anulacion') NOT NULL,
  cantidad DECIMAL(12,2) NOT NULL,
  stock DECIMAL(12,2) NOT NULL,
  motivo VARCHAR(255) NOT NULL DEFAULT '',
  usuario VARCHAR(120) NOT NULL,
  KEY movimientos_producto (producto_id, id),
  CONSTRAINT movimientos_producto_fk FOREIGN KEY (producto_id) REFERENCES productos(id),
  CONSTRAINT movimientos_venta_fk FOREIGN KEY (venta_id) REFERENCES ventas(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- La categoría «mercaderia» es compra de inventario: no resta utilidad (esa resta la hace el costo de lo vendido)
CREATE TABLE IF NOT EXISTS gastos (
  id CHAR(36) NOT NULL PRIMARY KEY,
  f DATE NOT NULL,
  categoria ENUM('mercaderia','alquiler','personal','servicios','transporte','publicidad','empaques','impuestos','otros') NOT NULL,
  descripcion VARCHAR(255) NOT NULL,
  monto DECIMAL(12,2) NOT NULL,
  metodo ENUM('Efectivo','Yape','Plin','Tarjeta','Transferencia') NOT NULL,
  comprobante VARCHAR(80) NOT NULL DEFAULT '',
  usuario VARCHAR(120) NOT NULL,
  creado DATETIME NOT NULL,
  KEY gastos_f (f)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
