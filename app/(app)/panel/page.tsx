'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Ficha } from '@/components/Iconos'
import { Grafico } from '@/components/Grafico'
import { useSesion } from '@/components/Sesion'
import { Estado, useDatos } from '@/components/ui'
import { cantidad, etiquetaTramo, money, nombreMes, nombrePeriodo, plural, sumarDias, type Cifras, type Periodo, type RankCliente, type RankProducto, type Tramo } from '@/lib/dominio'

type Resumen = {
  periodo: Periodo; desde: string; hasta: string; en_curso: boolean; actual: Cifras; anterior: Cifras & { desde: string; hasta: string }; serie: Tramo[]
  mes: string; productos: RankProducto[]; clientes: RankCliente[]; reponer: { id: string; nombre: string; stock: number; stock_min: number }[]; reponer_total: number
}
const PERIODOS: [Periodo, string, string][] = [['dia', 'Día', 'Ingresos diarios'], ['semana', 'Semana', 'Ingresos semanales'], ['quincena', 'Quincena', 'Ingresos quincenales'], ['mes', 'Mes', 'Ingresos mensuales']]

/** Cambio frente al periodo anterior. En los gastos, subir no es buena noticia. */
const Cambio = ({ antes, ahora, alReves }: { antes: number; ahora: number; alReves?: boolean }) => {
  if (antes <= 0) return <small>Sin datos para comparar</small>
  const p = Math.round(((ahora - antes) / antes) * 100)
  if (p >= 200) return <small className={alReves ? 'baja' : 'sube'}>▲ {(ahora / antes).toFixed(1)} veces</small>
  if (!p) return <small>Igual que antes</small>
  return <small className={(p > 0) !== !!alReves ? 'sube' : 'baja'}>{p > 0 ? '▲' : '▼'} {Math.abs(p)} %</small>
}

export default function Panel() {
  const { hoy } = useSesion()
  const [periodo, setPeriodo] = useState<Periodo>('mes')
  const [ref, setRef] = useState(hoy)
  const { datos: r, error } = useDatos<Resumen>('resumen', { periodo, ref })
  if (!r) return <><h1>Resumen general</h1><Estado error={error} cargando={!error} /></>
  const a = r.actual, b = r.anterior
  const [estrella, ...otros] = r.productos
  const primero = r.serie.findIndex((t) => t.ventas || t.gastos)
  const serie = r.serie.slice(Math.min(primero < 0 ? 0 : primero, r.serie.length - 6)) // sin los periodos vacíos de antes de empezar
  const mayor = r.clientes[0]?.total ?? 1

  return (
    <>
      <div className="cab">
        <h1>Resumen general</h1>
        <div className="seg" role="group" aria-label="Ver por">
          {PERIODOS.map(([p, n]) => <button key={p} aria-pressed={p === periodo} onClick={() => { setPeriodo(p); setRef(hoy) }}>{n}</button>)}
        </div>
      </div>
      {error && <p className="error" role="alert">{error}</p>}

      <section className="cuenta" aria-label="Utilidad del periodo">
        <header>
          <button className="ib" onClick={() => setRef(sumarDias(r.desde, -1))} aria-label="Periodo anterior">‹</button>
          <h2 aria-live="polite">{nombrePeriodo(r.periodo, r.desde, r.hasta)}</h2>
          <button className="ib" onClick={() => setRef(sumarDias(r.hasta, 1))} disabled={r.hasta >= hoy} aria-label="Periodo siguiente">›</button>
        </header>
        <div className="ecuacion">
          <div><span>Ventas</span><b>{money(a.ventas)}</b><Cambio antes={b.ventas} ahora={a.ventas} /></div>
          <i aria-label="menos">−</i>
          <div><span>Costo de lo vendido</span><b>{money(a.costo)}</b><small>Utilidad bruta {money(a.bruta)}</small></div>
          <i aria-label="menos">−</i>
          <div><span>Gastos</span><b>{money(a.gastos)}</b><Cambio antes={b.gastos} ahora={a.gastos} alReves /></div>
          <i aria-label="igual a">=</i>
          <div className={a.neta < 0 ? 'neta pierde' : 'neta'}><span>Utilidad neta</span><b>{money(a.neta)}</b><Cambio antes={b.neta} ahora={a.neta} /></div>
        </div>
        <p className="nota">
          {plural(a.n, 'venta', 'ventas')}{a.n > 0 && `, ${money(a.ventas / a.n)} en promedio`}. Se compara con {nombrePeriodo(r.periodo, b.desde, b.hasta).replace(/^./, (c) => c.toLowerCase())}{r.en_curso && ', hasta el mismo día'}.
          {a.compras > 0 && ` Compraste ${money(a.compras)} en mercadería; no resta aquí porque se descuenta al venderla.`}
          {a.sin_costo > 0 && <strong> {money(a.sin_costo)} en ventas no tienen costo registrado, así que la utilidad real es menor.</strong>}
        </p>
      </section>

      <section className="bloque">
        <h2>{PERIODOS.find(([p]) => p === r.periodo)![2]}</h2>
        <Grafico tramos={serie} etiqueta={(t) => etiquetaTramo(r.periodo, t.desde)} titulo={(t) => nombrePeriodo(r.periodo, t.desde, t.hasta)} elegido={r.desde} alElegir={(t) => setRef(t.desde)} />
      </section>

      <div className="par">
        <section className="bloque">
          <h2>Lo más vendido de {nombreMes(r.mes)}</h2>
          {!estrella ? <p className="vacio">Aún no hay ventas este mes. <Link href="/vender/">Registra la primera</Link>.</p> : <>
            <div className="estrella"><Ficha categoria={estrella.categoria} tam={72} /><div><b>{estrella.nombre}</b><p>{plural(estrella.cantidad, 'unidad', 'unidades')}, {money(estrella.importe)}</p></div></div>
            <ol className="lista" start={2}>{otros.map((p) => <li key={p.nombre}><Ficha categoria={p.categoria} tam={34} /><span>{p.nombre}</span><b>{cantidad(p.cantidad)} u.</b></li>)}</ol>
          </>}
        </section>
        <section className="bloque">
          <h2>Los 5 mejores clientes de {nombreMes(r.mes)}</h2>
          {!r.clientes.length ? <p className="vacio">Elige al cliente al registrar una venta y aparecerá aquí.</p> : (
            <ol className="podio">{r.clientes.map((c, i) => (
              <li key={c.id}><i>{i + 1}</i><span>{c.nombre}<small>{plural(c.compras, 'compra', 'compras')}</small></span><b>{money(c.total)}</b><em style={{ width: `${(c.total / mayor) * 100}%` }} /></li>
            ))}</ol>
          )}
        </section>
      </div>

      {r.reponer_total > 0 && (
        <section className="bloque">
          <div className="cab"><h2>Por reponer</h2><Link href="/inventario/">Ver los {r.reponer_total} en inventario</Link></div>
          <ul className="reponer">{r.reponer.map((p) => <li key={p.id}><span>{p.nombre}</span><b className={p.stock <= 0 ? 'sello falta' : 'sello bajo'}>{p.stock <= 0 ? 'Agotado' : `Quedan ${cantidad(p.stock)}`}</b></li>)}</ul>
        </section>
      )}
    </>
  )
}
