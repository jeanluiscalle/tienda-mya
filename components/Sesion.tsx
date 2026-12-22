'use client'

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { api, mensajeDe } from '@/lib/api'
import type { DatosSesion, Negocio, Usuario } from '@/lib/dominio'

type Sesion = { yo: Usuario; negocio: Negocio; hoy: string; demo: boolean; esAdmin: boolean; recargar: () => Promise<void>; salir: () => Promise<void> }
const Ctx = createContext<Sesion | null>(null)

export const useSesion = () => {
  const s = useContext(Ctx)
  if (!s) throw new Error('useSesion fuera de <ProveedorSesion>')
  return s
}

/** Pantallas que puede abrir un vendedor. La API vuelve a comprobar cada permiso. */
export const DE_VENDEDOR = ['/vender/', '/ventas/', '/clientes/']

export const ProveedorSesion = ({ children }: { children: ReactNode }) => {
  const router = useRouter()
  const ruta = usePathname()
  const [s, setS] = useState<DatosSesion | null>(null)
  const [error, setError] = useState('')

  const recargar = useCallback(async () => {
    try {
      const d = await api<DatosSesion>('sesion')
      if (d.usuario) setS(d)
      else router.replace('/login/')
    } catch (e) { setError(mensajeDe(e)) }
  }, [router])
  useEffect(() => { recargar() }, [recargar])

  const salir = useCallback(async () => { await api('salir').catch(() => null); router.replace('/login/') }, [router])
  const ajena = s?.usuario?.rol === 'vendedor' && !DE_VENDEDOR.includes(ruta)
  useEffect(() => { if (ajena) router.replace('/vender/') }, [ajena, router])

  if (error) return <main className="centro"><h1>No se pudo abrir el sistema</h1><p>{error}</p><button className="btn pri" onClick={() => location.reload()}>Intentar otra vez</button></main>
  if (!s?.usuario || !s.negocio || ajena) return <main className="centro"><p className="nota">Cargando…</p></main>
  return <Ctx.Provider value={{ yo: s.usuario, negocio: s.negocio, hoy: s.hoy, demo: s.demo, esAdmin: s.usuario.rol === 'admin', recargar, salir }}>{children}</Ctx.Provider>
}
