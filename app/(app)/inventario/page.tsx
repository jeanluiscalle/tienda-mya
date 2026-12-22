'use client'

import { useState } from 'react'
import { Ficha } from '@/components/Iconos'
import { Campo, Dialogo, Estado, Formulario, useAviso, useDatos } from '@/components/ui'
import { api, mensajeDe } from '@/lib/api'
import { CATEGORIAS, METODOS, cantidad, coincide, existencia, fechaCorta, hora, money, textoPaquete, type Movimiento, type Producto } from '@/lib/dominio'

const TIPOS: Record<string, string> = { inicial: 'Stock inicial', entrada: 'Entrada', salida: 'Salida', conteo: 'Conteo', venta: 'Venta', anulacion: 'Venta anulada' }
type FilaPaquete = { cant: string; gratis: string; precio: string }

const FormProducto = ({ p, alCerrar, alGuardar }: { p: Producto | null; alCerrar: () => void; alGuardar: () => void }) => {
  const [precio, setPrecio] = useState(p ? String(p.precio) : '')
  const [costo, setCosto] = useState(p?.costo ? String(p.costo) : '')
  const [paquetes, setPaquetes] = useState<FilaPaquete[]>((p?.paquetes ?? []).map((k) => ({ cant: String(k.cant), gratis: String(k.gratis), precio: String(k.precio) })))
  const gana = Number(precio) - Number(costo)
  const poner = (i: number, c: Partial<FilaPaquete>) => setPaquetes((l) => l.map((x, j) => (j === i ? { ...x, ...c } : x)))
  return (
    <Dialogo titulo={p ? 'Editar producto' : 'Nuevo producto'} alCerrar={alCerrar}>
      <Formulario boton="Guardar producto" alCancelar={alCerrar} alEnviar={async (d) => { await api('producto_guardar', { id: p?.id ?? '', ...Object.fromEntries(d), paquetes }); alGuardar() }}>
        <Campo etiqueta="Nombre" ancho><input name="nombre" defaultValue={p?.nombre} required minLength={2} maxLength={200} autoFocus /></Campo>
        <Campo etiqueta="Categoría"><select name="categoria" defaultValue={p?.categoria ?? 'Regalos'}>{CATEGORIAS.map((c) => <option key={c}>{c}</option>)}</select></Campo>
        <Campo etiqueta="Código (opcional)"><input name="codigo" defaultValue={p?.codigo} maxLength={60} /></Campo>
        <Campo etiqueta="Precio de venta S/"><input name="precio" type="number" min="0.01" step="0.01" inputMode="decimal" value={precio} onChange={(e) => setPrecio(e.target.value)} required /></Campo>
        <Campo etiqueta="Costo de compra S/" ayuda={Number(costo) > 0 && Number(precio) > 0 ? (gana >= 0 ? `Ganas ${money(gana)} por unidad` : `Pierdes ${money(-gana)} por unidad`) : 'Necesario para calcular tu utilidad'}><input name="costo" type="number" min="0" step="0.01" inputMode="decimal" value={costo} onChange={(e) => setCosto(e.target.value)} /></Campo>
        {!p && <Campo etiqueta="Stock actual"><input name="stock" type="number" min="0" step="1" inputMode="numeric" /></Campo>}
        <Campo etiqueta="Avisar cuando queden"><input name="stock_min" type="number" min="0" step="1" inputMode="numeric" defaultValue={p?.stock_min || ''} /></Campo>
        <fieldset className="todo paq">
          <legend>Precios por paquete</legend>
          {paquetes.map((k, i) => (
            <div key={i}>
              <label>Llevas <input type="number" min="1" step="1" value={k.cant} onChange={(e) => poner(i, { cant: e.target.value })} required /></label>
              <label>Gratis <input type="number" min="0" step="1" value={k.gratis} onChange={(e) => poner(i, { gratis: e.target.value })} /></label>
              <label>Pagas S/ <input type="number" min="0.01" step="0.01" value={k.precio} onChange={(e) => poner(i, { precio: e.target.value })} required /></label>
              <button type="button" className="ib" onClick={() => setPaquetes((l) => l.filter((_, j) => j !== i))} aria-label="Quitar paquete">✕</button>
            </div>
          ))}
          {paquetes.length < 5 && <button type="button" className="lnk" onClick={() => setPaquetes((l) => [...l, { cant: '', gratis: '', precio: '' }])}>Agregar paquete</button>}
        </fieldset>
      </Formulario>
    </Dialogo>
  )
}

const Mover = ({ p, alCerrar, alGuardar }: { p: Producto; alCerrar: () => void; alGuardar: () => void }) => {
  const [tipo, setTipo] = useState('entrada')
  const [gasto, setGasto] = useState(true)
  const { datos } = useDatos<Movimiento[]>('movimientos', { producto_id: p.id })
  return (
    <Dialogo titulo={p.nombre} alCerrar={alCerrar}>
      <p>Tienes <b>{cantidad(p.stock)}</b> en stock.</p>
      <div className="seg" role="group" aria-label="Tipo de movimiento">{[['entrada', 'Entrada'], ['salida', 'Salida'], ['conteo', 'Conteo']].map(([k, n]) => <button key={k} aria-pressed={k === tipo} onClick={() => setTipo(k)}>{n}</button>)}</div>
      <Formulario key={tipo} boton={{ entrada: 'Registrar entrada', salida: 'Registrar salida', conteo: 'Guardar conteo' }[tipo]!} alEnviar={async (d) => { await api('movimiento_crear', { producto_id: p.id, tipo, ...Object.fromEntries(d), gasto: tipo === 'entrada' && gasto }); alGuardar() }}>
        <Campo etiqueta={tipo === 'conteo' ? 'Unidades que contaste' : 'Cantidad'}><input name="cantidad" type="number" min={tipo === 'conteo' ? 0 : 1} step="1" inputMode="numeric" required autoFocus /></Campo>
        {tipo === 'entrada' && <Campo etiqueta="Costo por unidad S/"><input name="costo" type="number" min="0" step="0.01" inputMode="decimal" defaultValue={p.costo || ''} /></Campo>}
        <Campo etiqueta={tipo === 'salida' ? 'Motivo' : 'Nota (opcional)'} ancho><input name="motivo" required={tipo === 'salida'} maxLength={255} placeholder={tipo === 'entrada' ? 'Proveedor o número de factura' : tipo === 'salida' ? 'Producto dañado, uso propio…' : ''} /></Campo>
        {tipo === 'entrada' && <label className="check todo"><input type="checkbox" checked={gasto} onChange={(e) => setGasto(e.target.checked)} />Anotar la compra en Gastos</label>}
        {tipo === 'entrada' && gasto && <Campo etiqueta="Pagaste con"><select name="metodo">{METODOS.map((m) => <option key={m}>{m}</option>)}</select></Campo>}
      </Formulario>
      {datos && datos.length > 0 && <><h3>Movimientos</h3><ul className="movs">{datos.map((m, i) => (
        <li key={i}><span>{TIPOS[m.tipo]}{m.motivo && m.motivo !== TIPOS[m.tipo] && `: ${m.motivo}`}<small>{fechaCorta(m.f)}, {hora(m.f)}, {m.usuario}</small></span><b className={m.cantidad < 0 ? 'baja' : 'sube'}>{m.cantidad > 0 && '+'}{cantidad(m.cantidad)}</b><b>{cantidad(m.stock)}</b></li>
      ))}</ul></>}
    </Dialogo>
  )
}

export default function Inventario() {
  const { datos, error, recargar } = useDatos<Producto[]>('productos')
  const [busca, setBusca] = useState('')
  const [cat, setCat] = useState('')
  const [ver, setVer] = useState('activos')
  const [form, setForm] = useState<Producto | 'nuevo' | null>(null)
  const [mover, setMover] = useState<Producto | null>(null)
  const [aviso, avisar] = useAviso()
  const activos = (datos ?? []).filter((p) => p.activo)
  const l = (datos ?? []).filter((p) => (ver === 'archivados' ? !p.activo : p.activo && (ver === 'activos' || p.stock < 0 || (p.stock_min > 0 && p.stock <= p.stock_min))) && (!cat || p.categoria === cat) && coincide(busca, p.nombre, p.codigo))
  const valor = (k: 'costo' | 'precio') => activos.reduce((s, p) => s + Math.max(0, p.stock) * (p[k] ?? 0), 0)
  const listo = (t: string) => { setForm(null); setMover(null); recargar(); avisar(t) }

  return (
    <>
      <div className="cab"><h1>Inventario</h1><button className="btn pri" onClick={() => setForm('nuevo')}>Nuevo producto</button></div>
      <section className="ingresos" aria-label="Valor del inventario">
        <div><span>Productos</span><b>{activos.length}</b><small>{cantidad(activos.reduce((s, p) => s + Math.max(0, p.stock), 0))} unidades</small></div>
        <div><span>Lo que te costó</span><b>{money(valor('costo'))}</b><small>Valor al costo</small></div>
        <div><span>Si vendes todo</span><b>{money(valor('precio'))}</b><small>Valor al precio por unidad</small></div>
      </section>
      <div className="filtros">
        <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Busca por nombre o código" aria-label="Buscar producto" />
        <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Categoría"><option value="">Todas las categorías</option>{CATEGORIAS.map((c) => <option key={c}>{c}</option>)}</select>
        <select value={ver} onChange={(e) => setVer(e.target.value)} aria-label="Mostrar"><option value="activos">Todos</option><option value="reponer">Por reponer</option><option value="archivados">Archivados</option></select>
      </div>
      <Estado error={error} cargando={!datos && !error} />
      {datos && (l.length ? (
        <div className="hoja"><table className="tabla">
          <thead><tr><th>Producto</th><th className="n">Precio</th><th className="n">Costo</th><th className="n">Stock</th><th><span className="sr">Acciones</span></th></tr></thead>
          <tbody>{l.map((p) => { const e = existencia(p); return (
            <tr key={p.id}>
              <td className="prod"><Ficha categoria={p.categoria} /><span>{p.nombre}<small>{p.categoria}{p.codigo && `, ${p.codigo}`}</small>{p.paquetes.length > 0 && <small>Paquetes: {p.paquetes.map((k) => `${textoPaquete(k)} por ${money(k.precio)}`).join('; ')}</small>}</span></td>
              <td data-l="Precio" className="n">{money(p.precio)}</td><td data-l="Costo" className="n">{p.costo ? money(p.costo) : 'Falta'}</td>
              <td data-l="Stock" className="n">{e === 'bien' ? cantidad(p.stock) : <span className={`sello ${e}`}>{cantidad(p.stock)} {e === 'falta' ? 'agotado' : 'por reponer'}</span>}</td>
              <td className="acc"><button className="lnk" onClick={() => setMover(p)}>Mover stock</button><button className="lnk" onClick={() => setForm(p)}>Editar</button>
                <button className="lnk" onClick={() => api('producto_archivar', { id: p.id, activo: !p.activo }).then(() => listo(p.activo ? 'Producto archivado' : 'Producto recuperado')).catch((x) => avisar(mensajeDe(x)))}>{p.activo ? 'Archivar' : 'Recuperar'}</button></td>
            </tr>) })}</tbody>
        </table></div>
      ) : <p className="vacio">{datos.length ? 'Ningún producto coincide con estos filtros.' : 'Agrega tu primer producto con su precio, costo y stock.'}</p>)}
      {form && <FormProducto p={form === 'nuevo' ? null : form} alCerrar={() => setForm(null)} alGuardar={() => listo('Producto guardado')} />}
      {mover && <Mover p={mover} alCerrar={() => setMover(null)} alGuardar={() => listo('Stock actualizado')} />}
      {aviso}
    </>
  )
}
