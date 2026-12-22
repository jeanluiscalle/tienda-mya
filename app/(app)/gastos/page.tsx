'use client'

import { useState } from 'react'
import { useSesion } from '@/components/Sesion'
import { Campo, Dialogo, Estado, Formulario, SelectorRango, useAviso, useDatos } from '@/components/ui'
import { api } from '@/lib/api'
import { GASTOS, METODOS, fechaCorta, inicioMes, money, redondo, type Gasto } from '@/lib/dominio'

export default function Gastos() {
  const { hoy } = useSesion()
  const [rango, setRango] = useState({ desde: inicioMes(hoy), hasta: hoy })
  const [g, setG] = useState<Partial<Gasto> | null>(null)
  const [borrar, setBorrar] = useState<Gasto | null>(null)
  const [aviso, avisar] = useAviso()
  const { datos, error, recargar } = useDatos<Gasto[]>('gastos', rango)
  const suma = (f: (x: Gasto) => boolean) => redondo((datos ?? []).filter(f).reduce((s, x) => s + x.monto, 0))
  const cerrar = (t: string) => { setG(null); setBorrar(null); recargar(); avisar(t) }

  return (
    <>
      <div className="cab"><h1>Gastos</h1><button className="btn pri" onClick={() => setG({})}>Registrar gasto</button></div>
      <SelectorRango hoy={hoy} valor={rango} alCambiar={setRango} />
      <section className="ingresos" aria-label="Gastos del periodo">
        <div><span>Gastos del negocio</span><b>{money(suma((x) => x.categoria !== 'mercaderia'))}</b><small>Restan de tu utilidad</small></div>
        <div><span>Compra de mercadería</span><b>{money(suma((x) => x.categoria === 'mercaderia'))}</b><small>Se descuenta al vender cada producto</small></div>
        <div><span>Dinero que salió</span><b>{money(suma(() => true))}</b><small>Las dos sumas juntas</small></div>
      </section>
      <Estado error={error} cargando={!datos && !error} />
      {datos && (datos.length ? (
        <div className="hoja"><table className="tabla">
          <thead><tr><th>Fecha</th><th>Descripción</th><th>Categoría</th><th>Pago</th><th className="n">Monto</th><th><span className="sr">Acciones</span></th></tr></thead>
          <tbody>{datos.map((x) => (
            <tr key={x.id}><td data-l="Fecha">{fechaCorta(x.f)}</td><td data-l="Descripción">{x.descripcion}{x.comprobante && <small>{x.comprobante}</small>}</td><td data-l="Categoría">{GASTOS[x.categoria]}</td><td data-l="Pago">{x.metodo}</td>
              <td data-l="Monto" className="n"><b>{money(x.monto)}</b></td><td className="acc"><button className="lnk" onClick={() => setG(x)}>Editar</button><button className="lnk" onClick={() => setBorrar(x)}>Eliminar</button></td></tr>
          ))}</tbody>
        </table></div>
      ) : <p className="vacio">No hay gastos en estas fechas. Registra alquiler, transporte, bolsas y todo lo que pagues para ver tu utilidad real.</p>)}
      {g && (
        <Dialogo titulo={g.id ? 'Editar gasto' : 'Registrar gasto'} alCerrar={() => setG(null)}>
          <Formulario boton="Guardar gasto" alCancelar={() => setG(null)} alEnviar={async (d) => { await api('gasto_guardar', { id: g.id ?? '', ...Object.fromEntries(d) }); cerrar('Gasto guardado') }}>
            <Campo etiqueta="En qué gastaste" ancho><input name="descripcion" defaultValue={g.descripcion} required maxLength={255} autoFocus /></Campo>
            <Campo etiqueta="Monto S/"><input name="monto" type="number" min="0.01" step="0.01" inputMode="decimal" defaultValue={g.monto} required /></Campo>
            <Campo etiqueta="Fecha"><input name="f" type="date" max={hoy} defaultValue={g.f ?? hoy} required /></Campo>
            <Campo etiqueta="Categoría"><select name="categoria" defaultValue={g.categoria ?? 'otros'}>{Object.entries(GASTOS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></Campo>
            <Campo etiqueta="Método de pago"><select name="metodo" defaultValue={g.metodo ?? 'Efectivo'}>{METODOS.map((m) => <option key={m}>{m}</option>)}</select></Campo>
            <Campo etiqueta="Comprobante (opcional)" ancho><input name="comprobante" defaultValue={g.comprobante} maxLength={80} placeholder="Número de boleta o factura" /></Campo>
          </Formulario>
        </Dialogo>
      )}
      {borrar && (
        <Dialogo titulo="¿Eliminar este gasto?" alCerrar={() => setBorrar(null)}>
          <p>{borrar.descripcion}, {money(borrar.monto)}. No se puede recuperar.</p>
          <Formulario boton="Eliminar gasto" alCancelar={() => setBorrar(null)} alEnviar={async () => { await api('gasto_eliminar', { id: borrar.id }); cerrar('Gasto eliminado') }}>{null}</Formulario>
        </Dialogo>
      )}
      {aviso}
    </>
  )
}
