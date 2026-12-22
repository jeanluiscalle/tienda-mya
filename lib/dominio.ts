// Tipos, listas y formatos del negocio. Las listas tienen su par en public/api/_nucleo.php.

export const METODOS = ['Efectivo', 'Yape', 'Plin', 'Tarjeta', 'Transferencia'] as const
export const CATEGORIAS = ['Regalos', 'Souvenirs', 'Pines para Crocs', 'Gorras', 'Peluches y llaveros', 'Bisutería y accesorios', 'Juguetería', 'Librería', 'Ropa', 'Otros'] as const
export const GASTOS: Record<string, string> = {
  mercaderia: 'Compra de mercadería', alquiler: 'Alquiler y ferias', personal: 'Personal', servicios: 'Luz, agua e internet', transporte: 'Transporte y envíos',
  publicidad: 'Publicidad', empaques: 'Bolsas y empaques', impuestos: 'Impuestos', otros: 'Otros',
}
export const ROLES = { admin: 'Administrador', vendedor: 'Vendedor' } as const
export type Rol = keyof typeof ROLES

export type Usuario = { id: string; nombre: string; email: string; rol: Rol; activo: number }
export type Negocio = { nombre: string; ruc: string; telefono: string; direccion: string; mensaje: string }
export type DatosSesion = { usuario: Usuario | null; negocio: Negocio | null; hoy: string; demo: boolean }

export type Paquete = { cant: number; gratis: number; precio: number }
export type Producto = { id: string; codigo: string; nombre: string; categoria: string; precio: number; costo?: number; paquetes: Paquete[]; stock: number; stock_min: number; activo: number }
export type Movimiento = { f: string; tipo: string; cantidad: number; stock: number; motivo: string; usuario: string }
export type Cliente = { id: string; nombre: string; telefono: string; documento: string; direccion: string; notas: string; activo: number; compras?: number; compras_total?: number; ultima?: string | null }
export type Item = { producto_id: string | null; descripcion: string; detalle: string; categoria: string; cantidad: number; precio: number; costo?: number; importe: number }
export type Venta = {
  id: string; num: number; f: string; cliente_id: string | null; cliente: string | null; cliente_telefono: string | null; cliente_documento: string | null
  subtotal: number; descuento: number; total: number; costo?: number; metodo: string; nota: string; usuario: string
  anulada: string | null; anulada_por: string; anulada_motivo: string; items?: Item[]
}
export type Gasto = { id: string; f: string; categoria: string; descripcion: string; monto: number; metodo: string; comprobante: string; usuario: string }

export type Periodo = 'dia' | 'semana' | 'quincena' | 'mes'
export type Cifras = { n: number; ventas: number; costo: number; bruta: number; gastos: number; neta: number; compras: number; sin_costo: number }
export type Tramo = { desde: string; hasta: string; ventas: number; gastos: number; neta: number }
export type RankProducto = { nombre: string; categoria: string; cantidad: number; importe: number }
export type RankCliente = { id: string; nombre: string; telefono: string; compras: number; total: number }

const soles = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const money = (v: number) => `${v < 0 ? '−' : ''}S/\u00a0${soles.format(Math.abs(v))}`
export const cantidad = (v: number) => String(Math.round(v * 100) / 100).replace('-', '−')
export const redondo = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100
export const plural = (n: number, uno: string, varios: string) => `${cantidad(n)} ${n === 1 ? uno : varios}`
export const codigoVenta = (n: number) => `V-${String(n).padStart(5, '0')}`
export const textoPaquete = (p: Paquete) => `${p.cant}${p.gratis ? ` + ${p.gratis} gratis` : ''}`
export const existencia = (p: Producto): 'falta' | 'bajo' | 'bien' => (p.stock <= 0 ? 'falta' : p.stock_min > 0 && p.stock <= p.stock_min ? 'bajo' : 'bien')

/** Texto sin tildes ni mayúsculas, para buscar. */
export const llano = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
export const coincide = (busca: string, ...campos: string[]) => {
  const t = llano(campos.join(' '))
  return llano(busca).split(/\s+/).every((p) => t.includes(p))
}

// ---------- fechas: texto «AAAA-MM-DD» en hora de Perú, sin pasar por la zona horaria del equipo ----------
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre']
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
const utc = (f: string) => new Date(`${f.slice(0, 10)}T00:00:00Z`)
const texto = (d: Date) => d.toISOString().slice(0, 10)
const mayus = (s: string) => s[0].toUpperCase() + s.slice(1)

export const sumarDias = (f: string, n: number) => { const d = utc(f); d.setUTCDate(d.getUTCDate() + n); return texto(d) }
export const inicioMes = (f: string) => `${f.slice(0, 8)}01`
export const inicioSemana = (f: string) => sumarDias(f, -((utc(f).getUTCDay() + 6) % 7))
export const inicioQuincena = (f: string) => (Number(f.slice(8, 10)) <= 15 ? inicioMes(f) : `${f.slice(0, 8)}16`)
export const nombreMes = (f: string) => MESES[Number(f.slice(5, 7)) - 1]
export const fechaCorta = (f: string) => `${Number(f.slice(8, 10))} ${nombreMes(f).slice(0, 3)}`
export const fechaLarga = (f: string) => `${Number(f.slice(8, 10))} de ${nombreMes(f)} de ${f.slice(0, 4)}`
export const fechaNum = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}`
export const hora = (f: string) => { const h = Number(f.slice(11, 13)); return `${h % 12 || 12}:${f.slice(14, 16)} ${h < 12 ? 'a. m.' : 'p. m.'}` }
/** Fecha para Excel (usa los campos locales del objeto Date). */
export const fechaExcel = (f: string) => new Date(Number(f.slice(0, 4)), Number(f.slice(5, 7)) - 1, Number(f.slice(8, 10)), Number(f.slice(11, 13) || 0), Number(f.slice(14, 16) || 0))

export const nombrePeriodo = (p: Periodo, desde: string, hasta: string) =>
  p === 'dia' ? mayus(`${DIAS[utc(desde).getUTCDay()]} ${fechaLarga(desde)}`)
    : p === 'semana' ? `Semana del ${fechaCorta(desde)} al ${fechaCorta(hasta)}`
      : p === 'quincena' ? `${desde.endsWith('01') ? 'Primera' : 'Segunda'} quincena de ${nombreMes(desde)} ${desde.slice(0, 4)}`
        : mayus(`${nombreMes(desde)} ${desde.slice(0, 4)}`)

export const etiquetaTramo = (p: Periodo, desde: string) =>
  p === 'mes' ? mayus(nombreMes(desde).slice(0, 3)) : p === 'quincena' ? `${desde.endsWith('01') ? '1.ª' : '2.ª'} ${nombreMes(desde).slice(0, 3)}` : fechaCorta(desde)
