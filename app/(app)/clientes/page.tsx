'use client'

import { useState } from 'react'
import { FormCliente } from '@/components/FormCliente'
import { NotaVenta } from '@/components/NotaVenta'
import { useSesion } from '@/components/Sesion'
import { Dialogo, Estado, useAviso, useDatos } from '@/components/ui'
import { api, mensajeDe } from '@/lib/api'
import { codigoVenta, coincide, fechaCorta, fechaNum, money, plural, type Cliente, type Venta } from '@/lib/dominio'

const Compras = ({ c, alCerrar, alVer }: { c: Cliente; alCerrar: () => void; alVer: (id: string) => void }) => {
  const { datos, error } = useDatos<Venta[]>('cliente_compras', { id: c.id })
  return (
    <Dialogo titulo={c.nombre} alCerrar={alCerrar}>
      <p>{[c.telefono, c.documento, c.direccion].filter(Boolean).join(', ') || 'Sin datos de contacto'}</p>{c.notas && <p className="nota">{c.notas}</p>}
      <Estado error={error} cargando={!datos && !error} />
      {datos && (datos.length ? <ul className="movs">{datos.map((v) => <li key={v.id}><span><button className="lnk" onClick={() => alVer(v.id)}>{codigoVenta(v.num)}</button><small>{fechaNum(v.f)}, {v.metodo}{v.anulada && ', anulada'}</small></span><b>{money(v.total)}</b></li>)}</ul> : <p className="vacio">Todavía no tiene compras.</p>)}
    </Dialogo>
  )
}

export default function Clientes() {
  const { esAdmin } = useSesion()
  const { datos, error, recargar } = useDatos<Cliente[]>('clientes')
  const [busca, setBusca] = useState('')
  const [orden, setOrden] = useState('nombre')
  const [form, setForm] = useState<Cliente | 'nuevo' | null>(null)
  const [ver, setVer] = useState<Cliente | null>(null)
  const [venta, setVenta] = useState('')
  const [aviso, avisar] = useAviso()
  const l = (datos ?? []).filter((c) => (orden === 'archivados' ? !c.activo : c.activo) && coincide(busca, c.nombre, c.telefono, c.documento))
  if (orden === 'compras') l.sort((a, b) => (b.compras_total ?? 0) - (a.compras_total ?? 0))

  return (
    <>
      <div className="cab"><h1>Clientes</h1><button className="btn pri" onClick={() => setForm('nuevo')}>Nuevo cliente</button></div>
      <div className="filtros">
        <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Busca por nombre, celular o documento" aria-label="Buscar cliente" />
        {esAdmin && <select value={orden} onChange={(e) => setOrden(e.target.value)} aria-label="Ordenar"><option value="nombre">Por nombre</option><option value="compras">Los que más compran</option><option value="archivados">Archivados</option></select>}
      </div>
      <Estado error={error} cargando={!datos && !error} />
      {datos && (l.length ? (
        <div className="hoja"><table className="tabla">
          <thead><tr><th>Cliente</th><th>Celular</th>{esAdmin && <><th>Última compra</th><th className="n">Total comprado</th></>}<th><span className="sr">Acciones</span></th></tr></thead>
          <tbody>{l.map((c) => (
            <tr key={c.id}>
              <td data-l="Cliente">{esAdmin ? <button className="lnk" onClick={() => setVer(c)}>{c.nombre}</button> : c.nombre}{c.documento && <small>{c.documento}</small>}</td><td data-l="Celular">{c.telefono || 'Sin celular'}</td>
              {esAdmin && <><td data-l="Última compra">{c.ultima ? `${fechaCorta(c.ultima)} ${c.ultima.slice(0, 4)}` : 'Ninguna'}</td><td data-l="Total comprado" className="n"><b>{money(c.compras_total ?? 0)}</b><small>{plural(c.compras ?? 0, 'compra', 'compras')}</small></td></>}
              <td className="acc"><button className="lnk" onClick={() => setForm(c)}>Editar</button>{esAdmin && <button className="lnk" onClick={() => api('cliente_archivar', { id: c.id, activo: !c.activo }).then(() => { recargar(); avisar(c.activo ? 'Cliente archivado' : 'Cliente recuperado') }).catch((x) => avisar(mensajeDe(x)))}>{c.activo ? 'Archivar' : 'Recuperar'}</button>}</td>
            </tr>
          ))}</tbody>
        </table></div>
      ) : <p className="vacio">{datos.length ? 'Ningún cliente coincide.' : 'Registra a tus clientes para saber quiénes compran más.'}</p>)}
      {form && <FormCliente cliente={form === 'nuevo' ? undefined : form} alCerrar={() => setForm(null)} alGuardar={() => { setForm(null); recargar(); avisar('Cliente guardado') }} />}
      {ver && <Compras c={ver} alCerrar={() => setVer(null)} alVer={(id) => { setVer(null); setVenta(id) }} />}
      {venta && <NotaVenta id={venta} alCerrar={() => setVenta('')} alAnular={recargar} />}
      {aviso}
    </>
  )
}
