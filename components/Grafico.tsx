'use client'

import { useEffect, useRef, useState } from 'react'
import { money, type Tramo } from '@/lib/dominio'

const M = { t: 12, r: 4, b: 28, l: 58 }
const SERIES = [['ventas', 'Ventas', 'var(--s-ventas)'], ['gastos', 'Gastos', 'var(--s-gastos)']] as const

/** Marcas redondas desde 0 hasta cubrir el máximo. */
const marcasHasta = (max: number) => {
  const bruto = Math.max(max, 10) / 4
  const mag = 10 ** Math.floor(Math.log10(bruto))
  const paso = [1, 2, 2.5, 5, 10].map((f) => f * mag).find((p) => p >= bruto)!
  return Array.from({ length: Math.ceil(Math.max(max, 10) / paso) + 1 }, (_, i) => i * paso)
}
const corto = (v: number) => `S/ ${v >= 10000 ? `${v / 1000} mil` : v.toLocaleString('en-US')}`

/** Barras de ventas y gastos por tramo. Con alElegir, cada tramo es un botón que lo abre. */
export const Grafico = ({ tramos, etiqueta, titulo, elegido, alElegir }: {
  tramos: Tramo[]; etiqueta: (t: Tramo) => string; titulo: (t: Tramo) => string; elegido?: string; alElegir?: (t: Tramo) => void
}) => {
  const ref = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(640)
  const [sobre, setSobre] = useState<number | null>(null)
  useEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.round(e.contentRect.width))))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])

  const alto = 264, ih = alto - M.t - M.b
  const marcas = marcasHasta(Math.max(...tramos.flatMap((t) => [t.ventas, t.gastos])))
  const tope = marcas[marcas.length - 1]
  const y = (v: number) => M.t + ih - (v / tope) * ih
  const banda = (w - M.l - M.r) / tramos.length
  const ancho = Math.max(2, Math.min(24, banda * 0.36))
  const cx = (i: number) => M.l + banda * (i + 0.5)
  const salto = Math.ceil(46 / banda)
  const barra = (x: number, v: number) => {
    if (v <= 0) return ''
    const h = Math.max(1.5, M.t + ih - y(v)), r = Math.min(4, ancho / 2, h), a = M.t + ih - h
    return `M${x},${a + h}V${a + r}Q${x},${a} ${x + r},${a}H${x + ancho - r}Q${x + ancho},${a} ${x + ancho},${a + r}V${a + h}Z`
  }
  const t = sobre === null ? null : tramos[sobre]

  return (
    <div className="viz" ref={ref} onMouseLeave={() => setSobre(null)}>
      <p className="leyenda">{SERIES.map(([k, n, c]) => <span key={k}><i style={{ background: c }} />{n}</span>)}</p>
      <svg width={w} height={alto} role="group" aria-label="Ventas y gastos por periodo">
        {marcas.map((v) => <g key={v}><line x1={M.l} x2={w - M.r} y1={y(v)} y2={y(v)} className={v ? 'reja' : 'base'} /><text x={M.l - 8} y={y(v)} dy=".32em" textAnchor="end">{corto(v)}</text></g>)}
        {tramos.map((x, i) => {
          const sel = x.desde === elegido
          return (
            <g key={x.desde} className={alElegir ? 'tramo clic' : 'tramo'} role={alElegir ? 'button' : 'img'} tabIndex={alElegir ? 0 : undefined} aria-pressed={alElegir ? sel : undefined}
              aria-label={`${titulo(x)}: ventas ${money(x.ventas)}, gastos ${money(x.gastos)}, utilidad ${money(x.neta)}`}
              onMouseEnter={() => setSobre(i)} onFocus={() => setSobre(i)} onBlur={() => setSobre(null)}
              onClick={() => { setSobre(i); alElegir?.(x) }} onKeyDown={(e) => { if (alElegir && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); alElegir(x) } }}>
              <rect x={M.l + banda * i} y={M.t} width={banda} height={ih + M.b} className={sel ? 'fondo sel' : 'fondo'} rx={6} />
              {SERIES.map(([k, , c], j) => <path key={k} d={barra(cx(i) - ancho - 1 + j * (ancho + 2), x[k])} fill={c} />)}
              {(sel || (tramos.length - 1 - i) % salto === 0) && <text x={cx(i)} y={alto - 9} textAnchor="middle" className={sel ? 'sel' : undefined}>{etiqueta(x)}</text>}
            </g>
          )
        })}
      </svg>
      {t && sobre !== null && (
        <div className="globo" style={cx(sobre) > w / 2 ? { right: w - cx(sobre) + banda / 2 + 6 } : { left: cx(sobre) + banda / 2 + 6 }} aria-hidden="true">
          <b>{titulo(t)}</b>
          {SERIES.map(([k, n, c]) => <p key={k}><i style={{ background: c }} />{n}<span>{money(t[k])}</span></p>)}
          <p className="tot">Utilidad<span>{money(t.neta)}</span></p>
        </div>
      )}
    </div>
  )
}
