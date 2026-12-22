import type { ReactNode } from 'react'

// Trazos en una cuadrícula de 24 × 24
const TRAZOS: Record<string, ReactNode> = {
  panel: <path d="M4 20V11h4v9M10 20V4h4v16M16 20V8h4v12M2.5 20h19" />,
  vender: <path d="M3 4h2.5l2.3 11h10l2-7.5H6.4M9 20h.01M17 20h.01" />,
  ventas: <path d="M5 3l2.3 1.6L9.7 3 12 4.6 14.3 3l2.4 1.6L19 3v18l-2.3-1.6L14.3 21 12 19.4 9.7 21l-2.4-1.6L5 21zM9 9.5h6M9 13.5h6" />,
  gastos: <path d="M3 7h18v12H3zM6 7V4h12v3M12 15.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5" />,
  inventario: <path d="M12 3l8 4.3v9.4L12 21l-8-4.3V7.3zM4 7.3l8 4.4 8-4.4M12 11.7V21" />,
  clientes: <path d="M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M2.5 20c.5-3.8 3-6 6.5-6s6 2.2 6.5 6M16 4.5a3.3 3.3 0 0 1 0 6.2M18 14.6c2 .8 3.2 2.6 3.5 5.4" />,
  reportes: <path d="M6 3h8l4 4v14H6zM14 3v4h4M9.5 17.5v-3M12 17.5v-6M14.5 17.5v-4" />,
  ajustes: <path d="M4 7h8M18 7h2M4 17h2M12 17h8M15 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6M9 20a3 3 0 1 0 0-6 3 3 0 0 0 0 6" />,
  salir: <path d="M10 7V4h10v16H10v-3M15 12H3M7 8l-4 4 4 4" />,
  menu: <path d="M4 6.5h16M4 12h16M4 17.5h16" />,
  'Regalos': <path d="M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7S10.5 3 8.3 3a2 2 0 0 0 0 4zM12 7s1.5-4 3.7-4a2 2 0 0 1 0 4z" />,
  'Souvenirs': <path d="M12 21s7-6.3 7-11.5A7 7 0 0 0 5 9.5C5 14.7 12 21 12 21M12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5" />,
  'Pines para Crocs': <path d="M12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5M12 9.5c-3-6 3-6 0 0M14.4 11.2c5-4.5 6.7 1.2 0 0M13.5 14c5.8 3.3 1 6.9 0 0M10.5 14c-1 6.9-5.8 3.3 0 0M9.6 11.2c-6.7 1.2-5-4.5 0 0" />,
  'Gorras': <path d="M4 15a8 8 0 0 1 16 0M4 15h16M4 15c-1.5 0-2 1-2 2.5h11L20 15M12 7V5.5" />,
  'Peluches y llaveros': <path d="M12 20a7 7 0 1 0 0-14 7 7 0 0 0 0 14M6.8 8.3A2.7 2.7 0 1 1 9.5 5.5M17.2 8.3a2.7 2.7 0 1 0-2.7-2.8M9.5 11.5h.01M14.5 11.5h.01M10 15.5c1.3 1 2.7 1 4 0" />,
  'Bisutería y accesorios': <path d="M4 4c0 7 3.5 11 8 11s8-4 8-11M12 15l2.5 3-2.5 3-2.5-3z" />,
  'Juguetería': <path d="M3 12h8v8H3zM13 12h8v8h-8zM12 3l4 6.5H8z" />,
  'Librería': <path d="M4 20l1-4.5L16.5 4 20 7.5 8.5 19zM14 6.5l3.5 3.5" />,
  'Ropa': <path d="M8.5 4L3 7l2 4.5 2-1V20h10v-9.5l2 1L21 7l-5.5-3a3.5 3.5 0 0 1-7 0" />,
  'Otros': <path d="M12 4l2.3 5.2 5.7.6-4.2 3.8 1.2 5.6L12 16.3l-5 2.9 1.2-5.6L4 9.8l5.7-.6z" />,
}

export const Icono = ({ de, tam = 22 }: { de: string; tam?: number }) => (
  <svg viewBox="0 0 24 24" width={tam} height={tam} fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{TRAZOS[de] ?? TRAZOS.Otros}</svg>
)

// Cada categoría toma siempre el mismo color del logo
const TONOS: Record<string, string> = {
  'Regalos': 'lila', 'Souvenirs': 'ocre', 'Pines para Crocs': 'rosa', 'Gorras': 'teja', 'Peluches y llaveros': 'aqua',
  'Bisutería y accesorios': 'ocre', 'Juguetería': 'teja', 'Librería': 'aqua', 'Ropa': 'rosa', 'Otros': 'lila',
}
export const Ficha = ({ categoria, tam = 40 }: { categoria: string; tam?: number }) => (
  <span className={`ficha ${TONOS[categoria] ?? 'lila'}`} style={{ width: tam, height: tam }}><Icono de={categoria} tam={Math.round(tam * 0.6)} /></span>
)
