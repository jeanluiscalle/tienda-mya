'use client'

import { useMemo, useRef, useState } from 'react'
import { FormCliente } from '@/components/FormCliente'
import { Ficha } from '@/components/Iconos'
import { NotaVenta } from '@/components/NotaVenta'
import { useSesion } from '@/components/Sesion'
import { Campo, Dialogo, Estado, Formulario, useDatos } from '@/components/ui'
import { api, mensajeDe } from '@/lib/api'
import { CATEGORIAS, METODOS, cantidad, coincide, existencia, money, redondo, textoPaquete, type Cliente, type Paquete, type Producto, type Venta } from '@/lib/dominio'

type Linea = { clave: string; producto?: Producto; paquete?: Paquete; descripcion: string; cantidad: number; precio: number }
const unidades = (l: Linea) => l.cantidad * (l.paquete ? l.paquete.cant + l.paquete.gratis : 1)

export default function Vender() {
  const { hoy, esAdmin } = useSesion()
  const { datos: productos, error, recargar } = useDatos<Producto[]>('productos')
  const { datos: clientes, recargar: recargarClientes } = useDatos<Cliente[]>('clientes')
  const [busca, setBusca] = useState('')
  const [cat, setCat] = useState('')
  const [lineas, setLineas] = useState<Linea[]>([])
  const [cliente, setCliente] = useState<Cliente | null>(null)
  const [buscaCli, setBuscaCli] = useState('')
  const [metodo, setMetodo] = useState<string>('Efectivo')
  const [descuento, setDescuento] = useState('')
  const [fecha, setFecha] = useState(hoy)
  const [abierto, setAbierto] = useState<'suelto' | 'cliente' | Producto | null>(null)
  const [hecha, setHecha] = useState('')
  const [fallo, setFallo] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const idVenta = useRef('')
  const ticket = useRef<HTMLElement>(null)

  const activos = useMemo(() => (productos ?? []).filter((p) => p.activo), [productos])
  const visibles = activos.filter((p) => (!cat || p.categoria === cat) && coincide(busca, p.nombre, p.codigo, p.categoria))
  const subtotal = redondo(lineas.reduce((s, l) => s + redondo(l.cantidad * l.precio), 0))
  const rebaja = Math.max(0, Number(descuento) || 0)
  const total = redondo(subtotal - rebaja)
  const hallados = buscaCli ? (clientes ?? []).filter((c) => c.activo && coincide(buscaCli, c.nombre, c.telefono, c.documento)).slice(0, 5) : []

  /** Al cambiar la venta, el siguiente envío es una venta distinta. */
  const cambiar = (f: (l: Linea[]) => Linea[]) => { idVenta.current = ''; setFallo(''); setLineas(f) }
  const agregar = (p: Producto, paquete?: Paquete) => {
    const clave = p.id + (paquete ? JSON.stringify(paquete) : '')
    cambiar((l) => (l.some((x) => x.clave === clave) ? l.map((x) => (x.clave === clave ? { ...x, cantidad: x.cantidad + 1 } : x))
      : [...l, { clave, producto: p, paquete, descripcion: p.nombre, cantidad: 1, precio: paquete ? paquete.precio : p.precio }]))
    setAbierto(null)
  }
  const editar = (clave: string, c: Partial<Linea>) => cambiar((l) => l.map((x) => (x.clave === clave ? { ...x, ...c } : x)))
  const falta = (p: Producto) => lineas.reduce((s, l) => s + (l.producto?.id === p.id ? unidades(l) : 0), 0) > p.stock

  const cobrar = async () => {
    setOcupado(true); setFallo('')
    idVenta.current ||= crypto.randomUUID()
    try {
      const v = await api<Venta>('venta_crear', {
        id: idVenta.current, metodo, descuento: rebaja, cliente_id: cliente?.id ?? '', f: fecha,
        items: lineas.map((l) => ({ producto_id: l.producto?.id ?? '', paquete: l.paquete, descripcion: l.descripcion, cantidad: l.cantidad, precio: l.precio })),
      })
      idVenta.current = ''
      setLineas([]); setCliente(null); setBuscaCli(''); setDescuento(''); setMetodo('Efectivo'); setFecha(hoy); setHecha(v.id); recargar()
    } catch (e) { setFallo(mensajeDe(e)) } finally { setOcupado(false) }
  }

  return (
    <>
      <h1>Vender</h1>
      <div className="mostrador">
        <section aria-label="Productos">
          <div className="filtros">
            <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Busca por nombre o código" aria-label="Buscar producto"
              onKeyDown={(e) => { if (e.key === 'Enter' && busca && visibles.length === 1) { const p = visibles[0]; if (p.paquetes.length) setAbierto(p); else agregar(p); setBusca('') } }} />
            <button className="btn" onClick={() => setAbierto('suelto')}>Artículo suelto</button>
          </div>
          <div className="cats" role="group" aria-label="Categoría">
            {['', ...CATEGORIAS.filter((c) => activos.some((p) => p.categoria === c))].map((c) => <button key={c} aria-pressed={c === cat} onClick={() => setCat(c)}>{c || 'Todo'}</button>)}
          </div>
          <Estado error={error} cargando={!productos && !error} />
          <div className="vitrina">
            {visibles.map((p) => (
              <button key={p.id} onClick={() => (p.paquetes.length ? setAbierto(p) : agregar(p))}>
                <Ficha categoria={p.categoria} tam={48} />
                <span>{p.nombre}</span>
                <b>{money(p.precio)}</b>
                <small className={existencia(p)}>{p.stock <= 0 ? 'Sin stock' : `${cantidad(p.stock)} en stock`}{p.paquetes.length > 0 && ', con paquetes'}</small>
              </button>
            ))}
          </div>
          {productos && !visibles.length && <p className="vacio">{activos.length ? 'Ningún producto coincide. Prueba otra palabra o véndelo como artículo suelto.' : 'Tu catálogo está vacío. Agrega productos en Inventario o vende un artículo suelto.'}</p>}
        </section>

        <section className="ticket" aria-label="Venta actual" ref={ticket}>
          <h2>Venta actual</h2>
          {!lineas.length ? <p className="vacio">Toca un producto para agregarlo.</p> : (
            <ul>{lineas.map((l) => (
              <li key={l.clave}>
                <div><span>{l.descripcion}{l.paquete && <small>Paquete de {textoPaquete(l.paquete)}</small>}</span><button className="ib" onClick={() => cambiar((x) => x.filter((y) => y.clave !== l.clave))} aria-label={`Quitar ${l.descripcion}`}>✕</button></div>
                <div>
                  <span className="cant">
                    <button onClick={() => l.cantidad > 1 && editar(l.clave, { cantidad: l.cantidad - 1 })} disabled={l.cantidad <= 1} aria-label="Uno menos">−</button>
                    <input type="number" min={1} step={1} value={l.cantidad} onChange={(e) => editar(l.clave, { cantidad: Math.max(1, Math.floor(Number(e.target.value) || 1)) })} aria-label={`Cantidad de ${l.descripcion}`} />
                    <button onClick={() => editar(l.clave, { cantidad: l.cantidad + 1 })} aria-label="Uno más">+</button>
                  </span>
                  <b>{money(redondo(l.cantidad * l.precio))}</b>
                </div>
                {l.producto && falta(l.producto) && <small className="falta">El inventario marca {cantidad(l.producto.stock)}. Puedes vender y ajustar el conteo después.</small>}
              </li>
            ))}</ul>
          )}

          <div className="cobro">
            <div className="cli">
              {cliente ? <p><span>Cliente: <b>{cliente.nombre}</b></span><button className="lnk" onClick={() => { setCliente(null); idVenta.current = '' }}>Cambiar</button></p> : <>
                <label className="campo"><span>Cliente (opcional)</span><input value={buscaCli} onChange={(e) => setBuscaCli(e.target.value)} placeholder="Nombre, celular o DNI" /></label>
                {buscaCli && <div className="sug">
                  {hallados.map((c) => <button key={c.id} onClick={() => { setCliente(c); setBuscaCli(''); idVenta.current = '' }}>{c.nombre}<small>{c.telefono}</small></button>)}
                  <button onClick={() => setAbierto('cliente')}>Registrar a «{buscaCli}»</button>
                </div>}
              </>}
            </div>
            <fieldset><legend>Método de pago</legend><div className="metodos">
              {METODOS.map((m) => <label key={m}><input type="radio" name="metodo" checked={m === metodo} onChange={() => { setMetodo(m); idVenta.current = '' }} />{m}</label>)}
            </div></fieldset>
            <div className="dos">
              <label className="campo"><span>Descuento S/</span><input type="number" min={0} step="0.01" inputMode="decimal" value={descuento} onChange={(e) => { setDescuento(e.target.value); idVenta.current = '' }} placeholder="0.00" /></label>
              {esAdmin && <label className="campo"><span>Fecha</span><input type="date" value={fecha} max={hoy} onChange={(e) => { setFecha(e.target.value || hoy); idVenta.current = '' }} /></label>}
            </div>
            <p className="total"><span>Total</span><b>{money(Math.max(0, total))}</b></p>
            {total < 0 && <p className="error">El descuento es mayor que la venta.</p>}
            {fallo && <p className="error" role="alert">{fallo}</p>}
            <button className="btn pri grande" disabled={!lineas.length || total < 0 || ocupado} onClick={cobrar}>{ocupado ? 'Registrando…' : 'Registrar venta'}</button>
          </div>
        </section>
      </div>
      {lineas.length > 0 && <button className="ver-ticket" onClick={() => ticket.current?.scrollIntoView({ behavior: 'smooth' })}>Ver venta actual<b>{money(Math.max(0, total))}</b></button>}

      {abierto === 'suelto' && (
        <Dialogo titulo="Artículo suelto" alCerrar={() => setAbierto(null)}>
          <Formulario boton="Agregar a la venta" alCancelar={() => setAbierto(null)} alEnviar={async (d) => {
            cambiar((l) => [...l, { clave: crypto.randomUUID(), descripcion: String(d.get('descripcion')).trim(), cantidad: 1, precio: redondo(Number(d.get('precio'))) }]); setAbierto(null)
          }}>
            <Campo etiqueta="Qué vendes" ayuda="Para algo que no está en tu catálogo. No descuenta inventario." ancho><input name="descripcion" required pattern=".*\S.*" maxLength={200} autoFocus /></Campo>
            <Campo etiqueta="Precio S/"><input name="precio" type="number" min="0.01" step="0.01" inputMode="decimal" required /></Campo>
          </Formulario>
        </Dialogo>
      )}
      {abierto === 'cliente' && <FormCliente nombre={buscaCli} alCerrar={() => setAbierto(null)} alGuardar={(c) => { setCliente(c); setBuscaCli(''); setAbierto(null); idVenta.current = ''; recargarClientes() }} />}
      {abierto && typeof abierto === 'object' && (
        <Dialogo titulo={abierto.nombre} alCerrar={() => setAbierto(null)}>
          <div className="paquetes">
            <button onClick={() => agregar(abierto)}><span>1 unidad</span><b>{money(abierto.precio)}</b></button>
            {abierto.paquetes.map((k) => <button key={JSON.stringify(k)} onClick={() => agregar(abierto, k)}><span>{k.cant} unidades{k.gratis > 0 && <em>+{k.gratis} gratis</em>}</span><b>{money(k.precio)}</b></button>)}
          </div>
        </Dialogo>
      )}
      {hecha && <NotaVenta id={hecha} recien alCerrar={() => setHecha('')} />}
    </>
  )
}
