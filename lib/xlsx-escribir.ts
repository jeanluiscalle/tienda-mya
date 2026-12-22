// Creador mínimo de archivos .xlsx (Excel) en el navegador, sin librerías externas.
// Las fechas y los montos se guardan como fechas y números reales, para poder sumarlos y filtrarlos en Excel.

export type Celda = string | number | Date | null | undefined
export type ColumnaHoja = { titulo: string; ancho?: number; formato?: 'texto' | 'fecha' | 'fechaHora' | 'monto' }
export type Hoja = { nombre: string; columnas: ColumnaHoja[]; filas: Celda[][] }

// Índices de <cellXfs> en styles.xml
const ESTILO = { texto: 0, titulo: 1, fecha: 2, fechaHora: 3, monto: 4 } as const

const escapar = (s: string) => s
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '') // no permitidos en XML
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const letra = (i: number): string => (i >= 26 ? letra(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + (i % 26))

/** Fecha local → número de serie de Excel (días desde 1899-12-30). */
const serie = (d: Date) =>
  (Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds()) - Date.UTC(1899, 11, 30)) / 864e5

const celda = (ref: string, v: Celda, estilo: number) => {
  if (v === null || v === undefined || v === '') return ''
  if (v instanceof Date) return `<c r="${ref}" s="${estilo}"><v>${serie(v)}</v></c>`
  if (typeof v === 'number') return Number.isFinite(v) ? `<c r="${ref}" s="${estilo}"><v>${v}</v></c>` : ''
  // Texto en línea: Excel nunca lo interpreta como fórmula, aunque empiece con «=».
  return `<c r="${ref}" s="${estilo}" t="inlineStr"><is><t xml:space="preserve">${escapar(v)}</t></is></c>`
}

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'

const hojaXml = (h: Hoja) => {
  const ultima = letra(h.columnas.length - 1)
  const cab = h.columnas.map((c, i) => celda(`${letra(i)}1`, c.titulo, ESTILO.titulo)).join('')
  const filas = h.filas.map((f, r) =>
    `<row r="${r + 2}">${h.columnas.map((c, i) => celda(`${letra(i)}${r + 2}`, f[i], ESTILO[c.formato ?? 'texto'])).join('')}</row>`).join('')
  return `${XML}<worksheet xmlns="${NS}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`
    + `<cols>${h.columnas.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.ancho ?? 16}" customWidth="1"/>`).join('')}</cols>`
    + `<sheetData><row r="1">${cab}</row>${filas}</sheetData>`
    + (h.filas.length ? `<autoFilter ref="A1:${ultima}${h.filas.length + 1}"/>` : '') + '</worksheet>'
}

const ESTILOS = `${XML}<styleSheet xmlns="${NS}"><numFmts count="3"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy\\ hh:mm"/><numFmt numFmtId="166" formatCode="#,##0.00"/></numFmts>`
  + '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>'
  + '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF4A3F93"/></patternFill></fill></fills>'
  + '<borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="5"><xf xfId="0"/><xf fontId="1" fillId="2" xfId="0" applyFont="1" applyFill="1"/>'
  + [164, 165, 166].map((n) => `<xf numFmtId="${n}" xfId="0" applyNumberFormat="1"/>`).join('') + '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'

// ---------- ZIP sin compresión ----------
const TABLA_CRC = Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c })
const crc32 = (b: Uint8Array) => { let c = 0xffffffff; for (const x of b) c = TABLA_CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }

/** Escribe [bytes, valor] seguidos en little-endian. */
const campos = (l: [2 | 4, number][]) => {
  const v = new DataView(new ArrayBuffer(l.reduce((a, [n]) => a + n, 0))); let p = 0
  for (const [n, x] of l) { if (n === 2) v.setUint16(p, x, true); else v.setUint32(p, x, true); p += n }
  return new Uint8Array(v.buffer)
}

const zip = (archivos: [string, string][]) => {
  const enc = new TextEncoder()
  const partes: Uint8Array<ArrayBuffer>[] = [], indice: Uint8Array<ArrayBuffer>[] = []
  let pos = 0
  for (const [nombre, texto] of archivos) {
    const n = enc.encode(nombre), d = enc.encode(texto)
    // versión, opciones (nombres UTF-8), método 0, hora, fecha (1-1-1980), CRC, tamaños, largo del nombre, extra
    const comun: [2 | 4, number][] = [[2, 20], [2, 0x800], [2, 0], [2, 0], [2, 0x21], [4, crc32(d)], [4, d.length], [4, d.length], [2, n.length], [2, 0]]
    indice.push(campos([[4, 0x02014b50], [2, 20], ...comun, [2, 0], [2, 0], [2, 0], [4, 0], [4, pos]]), n)
    partes.push(campos([[4, 0x04034b50], ...comun]), n, d)
    pos += 30 + n.length + d.length
  }
  const tam = indice.reduce((a, x) => a + x.length, 0)
  const fin = campos([[4, 0x06054b50], [2, 0], [2, 0], [2, archivos.length], [2, archivos.length], [4, tam], [4, pos], [2, 0]])
  return new Blob([...partes, ...indice, fin], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
}

/** Arma un libro de Excel con una o más hojas (nombres de hasta 31 letras). */
export const crearXlsx = (hojas: Hoja[]): Blob => zip([
  ['[Content_Types].xml', `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${hojas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
  ['_rels/.rels', `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
  ['xl/workbook.xml', `${XML}<workbook xmlns="${NS}" xmlns:r="${REL}"><sheets>${hojas.map((h, i) => `<sheet name="${escapar(h.nombre)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
  ['xl/_rels/workbook.xml.rels', `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${hojas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${hojas.length + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>`],
  ['xl/styles.xml', ESTILOS],
  ...hojas.map((h, i): [string, string] => [`xl/worksheets/sheet${i + 1}.xml`, hojaXml(h)]),
])

/** Descarga el libro con el nombre indicado (sin extensión). */
export const descargarXlsx = (nombre: string, hojas: Hoja[]) => {
  const url = URL.createObjectURL(crearXlsx(hojas))
  const a = document.createElement('a')
  a.href = url; a.download = `${nombre}.xlsx`
  document.body.append(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}
