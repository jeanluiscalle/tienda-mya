'use client'

import { useState } from 'react'
import { useSesion } from '@/components/Sesion'
import { Campo, Dialogo, Estado, Formulario, useAviso, useDatos } from '@/components/ui'
import { api } from '@/lib/api'
import { ROLES, type Usuario } from '@/lib/dominio'

export default function Ajustes() {
  const { negocio, yo, demo, recargar: recargarSesion } = useSesion()
  const { datos, error, recargar } = useDatos<Usuario[]>('usuarios')
  const [form, setForm] = useState<Usuario | 'nuevo' | null>(null)
  const [vuelta, setVuelta] = useState(0)
  const [aviso, avisar] = useAviso()
  const u = form === 'nuevo' ? null : form
  return (
    <>
      <h1>Ajustes</h1>
      <section className="bloque"><h2>Datos del negocio</h2><p className="nota">Salen en la nota de venta y en los mensajes de WhatsApp.</p>
        <Formulario boton="Guardar datos" alEnviar={async (d) => { await api('negocio_guardar', Object.fromEntries(d)); await recargarSesion(); avisar('Datos guardados') }}>
          <Campo etiqueta="Nombre"><input name="nombre" defaultValue={negocio.nombre} required maxLength={160} /></Campo><Campo etiqueta="RUC (opcional)"><input name="ruc" defaultValue={negocio.ruc} maxLength={20} inputMode="numeric" /></Campo>
          <Campo etiqueta="Celular"><input name="telefono" defaultValue={negocio.telefono} maxLength={60} /></Campo><Campo etiqueta="Dirección"><input name="direccion" defaultValue={negocio.direccion} maxLength={255} /></Campo>
          <Campo etiqueta="Mensaje de despedida" ancho><input name="mensaje" defaultValue={negocio.mensaje} maxLength={255} /></Campo>
        </Formulario>
      </section>
      <section className="bloque"><div className="cab"><h2>Personas con acceso</h2><button className="btn" onClick={() => setForm('nuevo')}>Agregar persona</button></div>
        <p className="nota">El vendedor registra ventas y clientes y ve sus ventas de hoy. No ve costos, gastos ni utilidad.</p>
        <Estado error={error} cargando={!datos && !error} />
        {datos && <table className="tabla"><thead><tr><th>Nombre</th><th>Correo</th><th>Acceso</th><th><span className="sr">Acciones</span></th></tr></thead><tbody>{datos.map((x) => (
          <tr key={x.id}><td data-l="Nombre">{x.nombre}</td><td data-l="Correo">{x.email}</td><td data-l="Acceso">{x.activo ? ROLES[x.rol] : 'Sin acceso'}</td><td className="acc"><button className="lnk" onClick={() => setForm(x)}>Editar</button></td></tr>
        ))}</tbody></table>}
      </section>
      {!demo && <section className="bloque"><h2>Tu contraseña</h2>
        <Formulario key={vuelta} boton="Cambiar contraseña" alEnviar={async (d) => { await api('clave_cambiar', Object.fromEntries(d)); setVuelta((v) => v + 1); avisar('Contraseña cambiada') }}>
          <Campo etiqueta="Contraseña actual"><input name="actual" type="password" autoComplete="current-password" required /></Campo><Campo etiqueta="Contraseña nueva" ayuda="Mínimo 8 caracteres"><input name="nueva" type="password" autoComplete="new-password" minLength={8} required /></Campo>
        </Formulario>
      </section>}
      {form && (
        <Dialogo titulo={u ? 'Editar persona' : 'Agregar persona'} alCerrar={() => setForm(null)}>
          <Formulario boton="Guardar persona" alCancelar={() => setForm(null)} alEnviar={async (d) => { await api('usuario_guardar', { id: u?.id ?? '', ...Object.fromEntries(d), activo: !u || u.id === yo.id || d.get('activo') === 'on' }); setForm(null); recargar(); avisar('Persona guardada') }}>
            <Campo etiqueta="Nombre"><input name="nombre" defaultValue={u?.nombre} required minLength={2} maxLength={120} autoFocus /></Campo><Campo etiqueta="Correo"><input name="email" type="email" defaultValue={u?.email} required /></Campo>
            <Campo etiqueta="Rol"><select name="rol" defaultValue={u?.rol ?? 'vendedor'}>{Object.entries(ROLES).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></Campo>
            <Campo etiqueta={u ? 'Contraseña nueva' : 'Contraseña'} ayuda={u ? 'Déjala vacía para no cambiarla' : 'Mínimo 8 caracteres'}><input name="clave" type="password" autoComplete="new-password" minLength={8} required={!u} /></Campo>
            {u && u.id !== yo.id && <label className="check todo"><input type="checkbox" name="activo" defaultChecked={!!u.activo} />Puede entrar al sistema</label>}
          </Formulario>
        </Dialogo>
      )}
      {aviso}
    </>
  )
}
