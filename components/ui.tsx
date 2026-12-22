'use client'

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { api, mensajeDe } from '@/lib/api'
import { inicioMes, inicioQuincena, inicioSemana, sumarDias } from '@/lib/dominio'

/** Mensaje breve que se cierra solo: const [aviso, avisar] = useAviso() */
export const useAviso = () => {
  const [texto, setTexto] = useState('')
  useEffect(() => { if (!texto) return; const t = setTimeout(() => setTexto(''), 4500); return () => clearTimeout(t) }, [texto])
  return [<div key="aviso" className="toast-zona" role="status">{texto && <div className="toast">{texto}</div>}</div>, setTexto] as const
}

/** Ventana sobre la página. Se cierra con Escape o con su botón. */
export const Dialogo = ({ titulo, alCerrar, ancho = false, children }: { titulo: string; alCerrar: () => void; ancho?: boolean; children: ReactNode }) => {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => { const d = ref.current; d?.showModal(); return () => d?.close() }, [])
  return (
    <dialog ref={ref} className={ancho ? 'dlg ancho' : 'dlg'} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); alCerrar() }}>
      <header><h2 id={id}>{titulo}</h2><button type="button" className="ib" onClick={alCerrar} aria-label="Cerrar">✕</button></header>
      <div className="dlg-c">{children}</div>
    </dialog>
  )
}

export const Campo = ({ etiqueta, ayuda, ancho, children }: { etiqueta: string; ayuda?: string; ancho?: boolean; children: ReactNode }) => (
  <label className={ancho ? 'campo todo' : 'campo'}><span>{etiqueta}</span>{children}{ayuda && <small>{ayuda}</small>}</label>
)

/** Formulario que envía a la API, bloquea el doble clic y muestra el error junto al botón. */
export const Formulario = ({ alEnviar, boton, alCancelar, children }: { alEnviar: (d: FormData) => Promise<void>; boton: string; alCancelar?: () => void; children: ReactNode }) => {
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)
  return (
    <form onSubmit={async (e) => {
      e.preventDefault()
      const d = new FormData(e.currentTarget)
      setError(''); setOcupado(true)
      try { await alEnviar(d) } catch (x) { setError(mensajeDe(x)) } finally { setOcupado(false) }
    }}>
      <div className="campos">{children}</div>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="acciones">
        <button className="btn pri" disabled={ocupado}>{ocupado ? 'Guardando…' : boton}</button>
        {alCancelar && <button type="button" className="btn" onClick={alCancelar}>Cancelar</button>}
      </div>
    </form>
  )
}

/** Carga una consulta de la API y permite recargarla. Ignora respuestas que llegan tarde. */
export const useDatos = <T,>(accion: string, datos: object = {}) => {
  const clave = JSON.stringify(datos)
  const [r, setR] = useState<{ datos: T | null; error: string }>({ datos: null, error: '' })
  const [vuelta, setVuelta] = useState(0)
  useEffect(() => {
    let vigente = true
    api<T>(accion, JSON.parse(clave))
      .then((d) => { if (vigente) setR({ datos: d, error: '' }) })
      .catch((e) => { if (vigente) setR((a) => ({ datos: a.datos, error: mensajeDe(e) })) })
    return () => { vigente = false }
  }, [accion, clave, vuelta])
  return { ...r, recargar: useCallback(() => setVuelta((v) => v + 1), []) }
}

export const Estado = ({ error, cargando }: { error: string; cargando: boolean }) =>
  error ? <p className="error" role="alert">{error}</p> : cargando ? <p className="nota">Cargando…</p> : null

export type Rango = { desde: string; hasta: string }

/** Hoy, semana, quincena, mes o fechas a elección. */
export const SelectorRango = ({ hoy, valor, alCambiar }: { hoy: string; valor: Rango; alCambiar: (r: Rango) => void }) => {
  const mesPasado = inicioMes(sumarDias(inicioMes(hoy), -1))
  const atajos: [string, Rango][] = [
    ['Hoy', { desde: hoy, hasta: hoy }], ['Semana', { desde: inicioSemana(hoy), hasta: hoy }], ['Quincena', { desde: inicioQuincena(hoy), hasta: hoy }],
    ['Mes', { desde: inicioMes(hoy), hasta: hoy }], ['Mes pasado', { desde: mesPasado, hasta: sumarDias(inicioMes(hoy), -1) }],
  ]
  const elegido = atajos.findLast(([, r]) => r.desde === valor.desde && r.hasta === valor.hasta)?.[0]
  const [tocado, setTocado] = useState('Mes')
  const activo = atajos.some(([n, r]) => n === tocado && r.desde === valor.desde && r.hasta === valor.hasta) ? tocado : elegido
  return (
    <div className="rango">
      <div className="seg" role="group" aria-label="Periodo">
        {atajos.map(([n, r]) => <button key={n} type="button" aria-pressed={n === activo} onClick={() => { setTocado(n); alCambiar(r) }}>{n}</button>)}
      </div>
      <label>Desde <input type="date" value={valor.desde} max={hoy} onChange={(e) => e.target.value && alCambiar({ desde: e.target.value, hasta: e.target.value > valor.hasta ? e.target.value : valor.hasta })} /></label>
      <label>Hasta <input type="date" value={valor.hasta} min={valor.desde} max={hoy} onChange={(e) => e.target.value >= valor.desde && alCambiar({ ...valor, hasta: e.target.value })} /></label>
    </div>
  )
}
