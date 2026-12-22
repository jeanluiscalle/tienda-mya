'use client'

import { useState } from 'react'
import { Campo, Dialogo, Estado, Formulario, useDatos } from '@/components/ui'
import { useSesion } from '@/components/Sesion'
import { api } from '@/lib/api'
import { codigoVenta, fechaNum, hora, money, type Venta } from '@/lib/dominio'

/** Detalle de una venta: imprimir, enviar por WhatsApp y, para el administrador, anular. */
export const NotaVenta = ({ id, alCerrar, alAnular, recien = false }: { id: string; alCerrar: () => void; alAnular?: () => void; recien?: boolean }) => {
  const { negocio, esAdmin } = useSesion()
  const { datos: v, error, recargar } = useDatos<Venta>('venta', { id })
  const [anulando, setAnulando] = useState(false)
  if (!v?.items) return <Dialogo titulo="Venta" alCerrar={alCerrar}><Estado error={error} cargando={!error} /></Dialogo>

  const lineas = v.items.map((i) => `${i.cantidad} x ${i.descripcion}${i.detalle ? ` (${i.detalle})` : ''}: ${money(i.importe)}`)
  const mensaje = [`*${negocio.nombre}*`, `Nota de venta ${codigoVenta(v.num)}`, '', ...lineas, ...(v.descuento ? [`Descuento: ${money(-v.descuento)}`] : []), `*Total: ${money(v.total)}*`, '', negocio.mensaje].join('\n')
  const cel = (v.cliente_telefono ?? '').replace(/\D/g, '')
  const enlace = `https://wa.me/${cel.length === 9 ? `51${cel}` : cel}?text=${encodeURIComponent(mensaje)}`

  return (
    <Dialogo titulo={recien ? `Venta registrada: ${money(v.total)}` : `Venta ${codigoVenta(v.num)}`} alCerrar={alCerrar}>
      <article className="nota-venta">
        <header>
          <img src="/logo.webp" alt="" width={84} height={84} />
          <div><h3>{negocio.nombre}</h3>{negocio.ruc && <p>RUC {negocio.ruc}</p>}<p>{negocio.direccion}</p><p>{negocio.telefono}</p></div>
        </header>
        {v.anulada && <p className="error">Anulada el {fechaNum(v.anulada)} por {v.anulada_por}: {v.anulada_motivo}</p>}
        <dl>
          <dt>Nota de venta</dt><dd>{codigoVenta(v.num)}</dd><dt>Fecha</dt><dd>{fechaNum(v.f)}, {hora(v.f)}</dd>
          <dt>Cliente</dt><dd>{v.cliente ?? 'Público general'}{v.cliente_documento && `, ${v.cliente_documento}`}</dd><dt>Atendió</dt><dd>{v.usuario}</dd>
        </dl>
        <table>
          <tbody>{v.items.map((i, k) => <tr key={k}><td className="n">{i.cantidad}</td><td>{i.descripcion}{i.detalle && <small>{i.detalle}</small>}</td><td className="n">{money(i.importe)}</td></tr>)}</tbody>
          <tfoot>
            {v.descuento > 0 && <tr><td /><td>Descuento</td><td className="n">{money(-v.descuento)}</td></tr>}
            <tr className="total"><td /><td>Total, {v.metodo}</td><td className="n">{money(v.total)}</td></tr>
          </tfoot>
        </table>
        {v.nota && <p>{v.nota}</p>}
        <p className="pie">{negocio.mensaje}<small>Nota interna. No es comprobante de pago para SUNAT.</small></p>
      </article>
      {anulando ? (
        <Formulario boton="Anular venta" alCancelar={() => setAnulando(false)} alEnviar={async (d) => { await api('venta_anular', { id, motivo: d.get('motivo') }); setAnulando(false); recargar(); alAnular?.() }}>
          <Campo etiqueta="Motivo de la anulación" ayuda="Los productos vuelven al inventario y la venta deja de sumar en tus ingresos." ancho><input name="motivo" required maxLength={255} autoFocus /></Campo>
        </Formulario>
      ) : (
        <div className="acciones">
          {recien && <button className="btn pri" onClick={alCerrar}>Nueva venta</button>}
          {!v.anulada && <a className="btn" href={enlace} target="_blank" rel="noreferrer">Enviar por WhatsApp</a>}
          <button className="btn" onClick={() => window.print()}>Imprimir</button>
          {esAdmin && !v.anulada && !recien && <button className="btn peligro" onClick={() => setAnulando(true)}>Anular</button>}
        </div>
      )}
    </Dialogo>
  )
}
