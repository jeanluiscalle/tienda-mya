'use client'

import { useState } from 'react'
import { Grafico } from '@/components/Grafico'
import { useSesion } from '@/components/Sesion'
import { Estado, SelectorRango, useDatos } from '@/components/ui'
import { GASTOS, cantidad, etiquetaTramo, fechaExcel, fechaLarga, inicioMes, money, nombrePeriodo, type Cifras, type Periodo, type RankCliente, type RankProducto, type Tramo } from '@/lib/dominio'
import { descargarXlsx, type ColumnaHoja } from '@/lib/xlsx-escribir'

type Parte = { nombre: string; total: number }
type Reporte = {
  desde: string; hasta: string; por: Periodo; cifras: Cifras; detalle: Tramo[]; metodos: Parte[]; categorias: Parte[]; gastos: Parte[]
  productos: RankProducto[]; clientes: RankCliente[]; inventario: { costo: number; venta: number }
}

const Partes = ({ titulo, l, vacio, sinPorcentaje }: { titulo: string; l: Parte[]; vacio: string; sinPorcentaje?: boolean }) => {
  const total = l.reduce((s, x) => s + x.total, 0)
  return (
    <section className="bloque"><h2>{titulo}</h2>
      {!l.length ? <p className="vacio">{vacio}</p> : <ul className="partes">{l.map((x) => <li key={x.nombre}><span>{x.nombre}</span><b>{money(x.total)}</b><small>{!sinPorcentaje && `${Math.round((x.total / total) * 100)} %`}</small><em style={{ width: `${(x.total / l[0].total) * 100}%` }} /></li>)}</ul>}
    </section>
  )
}

export default function Reportes() {
  const { hoy, negocio } = useSesion()
  const [rango, setRango] = useState({ desde: inicioMes(hoy), hasta: hoy })
  const { datos: r, error } = useDatos<Reporte>('reporte', rango)
  const c = r?.cifras

  const excel = () => {
    if (!r || !c) return
    const texto = (titulo: string, ancho = 30): ColumnaHoja => ({ titulo, ancho }), monto = (titulo: string): ColumnaHoja => ({ titulo, formato: 'monto' })
    const gastos = r.gastos.map((x) => ({ ...x, nombre: GASTOS[x.nombre] }))
    descargarXlsx(`Reporte M&A ${r.desde} a ${r.hasta}`, [
      { nombre: 'Resumen', columnas: [texto('Concepto', 36), monto('Monto')], filas: [['Ventas', c.ventas], ['Costo de lo vendido', c.costo], ['Utilidad bruta', c.bruta], ['Gastos del negocio', c.gastos], ['Utilidad neta', c.neta], ['Compra de mercadería (aparte)', c.compras], ['Número de ventas', c.n], ['Inventario de hoy al costo', r.inventario.costo]] },
      { nombre: r.por === 'dia' ? 'Por día' : 'Por mes', columnas: [{ titulo: 'Desde', formato: 'fecha' }, { titulo: 'Hasta', formato: 'fecha' }, monto('Ventas'), monto('Gastos'), monto('Utilidad neta')], filas: r.detalle.map((t) => [fechaExcel(t.desde), fechaExcel(t.hasta), t.ventas, t.gastos, t.neta]) },
      { nombre: 'Productos', columnas: [texto('Producto', 40), texto('Categoría', 24), { titulo: 'Unidades' }, monto('Importe')], filas: r.productos.map((p) => [p.nombre, p.categoria, p.cantidad, p.importe]) },
      { nombre: 'Clientes', columnas: [texto('Cliente'), texto('Celular', 16), { titulo: 'Compras' }, monto('Total')], filas: r.clientes.map((x) => [x.nombre, x.telefono, x.compras, x.total]) },
      ...([['Métodos de pago', r.metodos], ['Categorías', r.categorias], ['Gastos', gastos]] as [string, Parte[]][]).map(([nombre, l]) => ({ nombre, columnas: [texto(nombre), monto('Total')], filas: l.map((x) => [x.nombre, x.total]) })),
    ])
  }

  return (
    <>
      <div className="cab"><h1>Reportes</h1><div className="acciones"><button className="btn" onClick={() => window.print()} disabled={!r}>Imprimir o PDF</button><button className="btn pri" onClick={excel} disabled={!r}>Descargar Excel</button></div></div>
      <SelectorRango hoy={hoy} valor={rango} alCambiar={setRango} />
      <Estado error={error} cargando={!r && !error} />
      {r && c && <>
        <p className="solo-papel">{negocio.nombre}. Del {fechaLarga(r.desde)} al {fechaLarga(r.hasta)}.</p>
        <section className="bloque resultado"><h2>Resultado</h2><table><tbody>
          <tr><td>Ventas</td><td className="n">{money(c.ventas)}</td></tr><tr><td>Costo de lo vendido</td><td className="n">{money(-c.costo)}</td></tr>
          <tr className="sub"><td>Utilidad bruta</td><td className="n">{money(c.bruta)}</td></tr><tr><td>Gastos del negocio</td><td className="n">{money(-c.gastos)}</td></tr>
          <tr className="total"><td>Utilidad neta</td><td className="n">{money(c.neta)}</td></tr>
        </tbody></table>
          <p className="nota">De cada S/ 100 vendidos te quedan {c.ventas > 0 ? money((c.neta / c.ventas) * 100) : money(0)}. Mercadería comprada: {money(c.compras)}. Inventario de hoy al costo: {money(r.inventario.costo)}.{c.sin_costo > 0 && ` ${money(c.sin_costo)} en ventas no tienen costo registrado.`}</p>
        </section>
        {r.detalle.length > 1 && <section className="bloque"><h2>Ventas y gastos por {r.por === 'dia' ? 'día' : 'mes'}</h2>
          <Grafico tramos={r.detalle} etiqueta={(t) => etiquetaTramo(r.por, t.desde)} titulo={(t) => nombrePeriodo(r.por, t.desde, t.hasta)} />
          <details><summary>Ver en tabla</summary><table className="tabla"><thead><tr><th>{r.por === 'dia' ? 'Día' : 'Mes'}</th><th className="n">Ventas</th><th className="n">Gastos</th><th className="n">Utilidad</th></tr></thead>
            <tbody>{r.detalle.map((t) => <tr key={t.desde}><td className="tit">{nombrePeriodo(r.por, t.desde, t.hasta)}</td><td data-l="Ventas" className="n">{money(t.ventas)}</td><td data-l="Gastos" className="n">{money(t.gastos)}</td><td data-l="Utilidad" className="n">{money(t.neta)}</td></tr>)}</tbody></table></details>
        </section>}
        <div className="par">
          <Partes titulo="Ventas por categoría" l={r.categorias} vacio="Sin ventas en estas fechas." />
          <Partes titulo="Cómo te pagaron" l={r.metodos} vacio="Sin ventas en estas fechas." />
          <Partes titulo="Productos que más ingresos dejaron" sinPorcentaje l={r.productos.map((p) => ({ nombre: `${p.nombre}, ${cantidad(p.cantidad)} u.`, total: p.importe })).sort((a, b) => b.total - a.total).slice(0, 10)} vacio="Sin ventas en estas fechas." />
          <Partes titulo="En qué gastaste" l={r.gastos.map((x) => ({ ...x, nombre: GASTOS[x.nombre] }))} vacio="Sin gastos en estas fechas." />
        </div>
      </>}
    </>
  )
}
