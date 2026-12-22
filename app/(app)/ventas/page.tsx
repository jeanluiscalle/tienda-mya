'use client'

import { useState } from 'react'
import { NotaVenta } from '@/components/NotaVenta'
import { useSesion } from '@/components/Sesion'
import { Estado, SelectorRango, useDatos } from '@/components/ui'
import { METODOS, codigoVenta, coincide, fechaCorta, fechaExcel, hora, inicioMes, money, plural, redondo, type Venta } from '@/lib/dominio'
import { descargarXlsx } from '@/lib/xlsx-escribir'

export default function Ventas() {
  const { hoy, esAdmin } = useSesion()
  const [rango, setRango] = useState({ desde: esAdmin ? inicioMes(hoy) : hoy, hasta: hoy })
  const [busca, setBusca] = useState('')
  const [metodo, setMetodo] = useState('')
  const [abierta, setAbierta] = useState('')
  const { datos, error, recargar } = useDatos<Venta[]>('ventas', rango)
  const l = (datos ?? []).filter((v) => (!metodo || v.metodo === metodo) && coincide(busca, codigoVenta(v.num), v.cliente ?? 'Público general', v.usuario))
  const validas = l.filter((v) => !v.anulada)
  const suma = (x: Venta[]) => redondo(x.reduce((s, v) => s + v.total, 0))

  const excel = () => descargarXlsx(`Ventas M&A ${rango.desde} a ${rango.hasta}`, [{
    nombre: 'Ventas',
    columnas: [{ titulo: 'Número' }, { titulo: 'Fecha', formato: 'fechaHora', ancho: 18 }, { titulo: 'Cliente', ancho: 30 }, { titulo: 'Pago' }, { titulo: 'Subtotal', formato: 'monto' }, { titulo: 'Descuento', formato: 'monto' }, { titulo: 'Total', formato: 'monto' }, { titulo: 'Costo', formato: 'monto' }, { titulo: 'Atendió', ancho: 20 }, { titulo: 'Estado' }],
    filas: l.map((v) => [codigoVenta(v.num), fechaExcel(v.f), v.cliente ?? 'Público general', v.metodo, v.subtotal, v.descuento, v.total, v.costo, v.usuario, v.anulada ? 'Anulada' : 'Válida']),
  }])

  return (
    <>
      <div className="cab"><h1>{esAdmin ? 'Ventas e ingresos' : 'Mis ventas de hoy'}</h1>{esAdmin && <button className="btn" onClick={excel} disabled={!l.length}>Descargar Excel</button>}</div>
      {esAdmin && <SelectorRango hoy={hoy} valor={rango} alCambiar={setRango} />}
      <section className="ingresos" aria-label="Ingresos del periodo">
        <div><span>Ingresos</span><b>{money(suma(validas))}</b><small>{plural(validas.length, 'venta', 'ventas')}</small></div>
        {METODOS.map((m) => { const x = validas.filter((v) => v.metodo === m); return x.length > 0 && <div key={m}><span>{m}</span><b>{money(suma(x))}</b><small>{plural(x.length, 'venta', 'ventas')}</small></div> })}
      </section>
      <div className="filtros">
        <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Busca por número, cliente o vendedor" aria-label="Buscar venta" />
        <select value={metodo} onChange={(e) => setMetodo(e.target.value)} aria-label="Método de pago"><option value="">Todos los pagos</option>{METODOS.map((m) => <option key={m}>{m}</option>)}</select>
      </div>
      <Estado error={error} cargando={!datos && !error} />
      {datos && (l.length ? (
        <div className="hoja"><table className="tabla">
          <thead><tr><th>Venta</th><th>Fecha</th><th>Cliente</th><th>Pago</th><th>Atendió</th><th className="n">Total</th></tr></thead>
          <tbody>{l.map((v) => (
            <tr key={v.id} className={v.anulada ? 'anulada' : undefined}>
              <td data-l="Venta"><button className="lnk" onClick={() => setAbierta(v.id)}>{codigoVenta(v.num)}</button>{v.anulada && <span className="sello falta">Anulada</span>}</td>
              <td data-l="Fecha">{fechaCorta(v.f)}, {hora(v.f)}</td><td data-l="Cliente">{v.cliente ?? 'Público general'}</td><td data-l="Pago">{v.metodo}</td><td data-l="Atendió">{v.usuario}</td><td data-l="Total" className="n"><b>{money(v.total)}</b></td>
            </tr>
          ))}</tbody>
        </table></div>
      ) : <p className="vacio">No hay ventas con estos filtros.</p>)}
      {abierta && <NotaVenta id={abierta} alCerrar={() => setAbierta('')} alAnular={recargar} />}
    </>
  )
}
