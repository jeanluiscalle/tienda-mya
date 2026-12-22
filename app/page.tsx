'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

/** La portada lleva al resumen; quien no tenga permiso pasa a Vender o al ingreso. */
export default function Inicio() {
  const router = useRouter()
  useEffect(() => { router.replace('/panel/') }, [router])
  return <main className="centro"><p className="nota">Cargando…</p></main>
}
