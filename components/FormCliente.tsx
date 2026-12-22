'use client'

import { Campo, Dialogo, Formulario } from '@/components/ui'
import { api } from '@/lib/api'
import type { Cliente } from '@/lib/dominio'

export const FormCliente = ({ cliente, nombre = '', alCerrar, alGuardar }: { cliente?: Cliente; nombre?: string; alCerrar: () => void; alGuardar: (c: Cliente) => void }) => (
  <Dialogo titulo={cliente ? 'Editar cliente' : 'Nuevo cliente'} alCerrar={alCerrar}>
    <Formulario boton="Guardar cliente" alCancelar={alCerrar} alEnviar={async (d) => alGuardar(await api<Cliente>('cliente_guardar', { id: cliente?.id ?? '', ...Object.fromEntries(d) }))}>
      <Campo etiqueta="Nombre" ancho><input name="nombre" defaultValue={cliente?.nombre ?? nombre} required minLength={2} maxLength={160} autoFocus /></Campo>
      <Campo etiqueta="Celular"><input name="telefono" type="tel" defaultValue={cliente?.telefono} maxLength={40} /></Campo>
      <Campo etiqueta="DNI o RUC"><input name="documento" inputMode="numeric" defaultValue={cliente?.documento} maxLength={20} /></Campo>
      <Campo etiqueta="Dirección" ancho><input name="direccion" defaultValue={cliente?.direccion} maxLength={255} /></Campo>
      <Campo etiqueta="Notas" ayuda="Gustos, fechas especiales, tallas." ancho><textarea name="notas" defaultValue={cliente?.notas} maxLength={500} rows={2} /></Campo>
    </Formulario>
  </Dialogo>
)
