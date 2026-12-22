'use client'

import { useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { DE_VENDEDOR, useSesion } from '@/components/Sesion'
import { Icono } from '@/components/Iconos'
import { ROLES } from '@/lib/dominio'

const VISTAS = [
  ['/panel/', 'Resumen general', 'panel'], ['/vender/', 'Vender', 'vender'], ['/ventas/', 'Ventas e ingresos', 'ventas'], ['/gastos/', 'Gastos', 'gastos'],
  ['/inventario/', 'Inventario', 'inventario'], ['/clientes/', 'Clientes', 'clientes'], ['/reportes/', 'Reportes', 'reportes'], ['/ajustes/', 'Ajustes', 'ajustes'],
] as const

/** Menú a la izquierda; en pantallas de hasta 900 px se abre desde la barra superior. */
export const Marco = ({ children }: { children: ReactNode }) => {
  const { yo, esAdmin, negocio, demo, salir } = useSesion()
  const ruta = usePathname()
  const [abierto, setAbierto] = useState(false)
  useEffect(() => { setAbierto(false) }, [ruta])
  useEffect(() => {
    if (!abierto) return
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') setAbierto(false) }
    document.addEventListener('keydown', tecla)
    return () => document.removeEventListener('keydown', tecla)
  }, [abierto])

  return (
    <div className={abierto ? 'app abierto' : 'app'}>
      <header className="barra">
        <button className="ib" onClick={() => setAbierto(true)} aria-label="Abrir menú" aria-expanded={abierto} aria-controls="menu"><Icono de="menu" /></button>
        <img src="/logo.webp" alt="" width={40} height={40} /><b>{negocio.nombre}</b>
        {ruta !== '/vender/' && <Link href="/vender/" className="btn pri chico">Vender</Link>}
      </header>
      <div className="velo" onClick={() => setAbierto(false)} aria-hidden="true" />
      <aside className="menu" id="menu">
        <img src="/logo.webp" alt={negocio.nombre} width={132} height={132} />
        <nav aria-label="Secciones">
          {VISTAS.filter(([r]) => esAdmin || DE_VENDEDOR.includes(r)).map(([r, texto, icono]) => (
            <Link key={r} href={r} aria-current={ruta === r ? 'page' : undefined} onClick={() => setAbierto(false)}><Icono de={icono} />{texto}</Link>
          ))}
        </nav>
        <div className="menu-p">
          <p><b>{yo.nombre}</b><small>{ROLES[yo.rol]}</small></p>
          <button className="ib" onClick={salir} aria-label="Cerrar sesión" title="Cerrar sesión"><Icono de="salir" /></button>
        </div>
      </aside>
      <main>
        {demo && <p className="demo">Demostración: los productos, clientes y ventas son datos de ejemplo.</p>}
        {children}
      </main>
    </div>
  )
}
