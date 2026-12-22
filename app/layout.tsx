import type { Metadata, Viewport } from 'next'
import { Figtree, Gabarito } from 'next/font/google'
import './globals.css'

const texto = Figtree({ subsets: ['latin'], variable: '--f-texto', display: 'swap' })
const titulo = Gabarito({ subsets: ['latin'], variable: '--f-titulo', display: 'swap' })

export const metadata: Metadata = {
  title: 'Tienda M&A, administración',
  description: 'Ventas, gastos, inventario, clientes y reportes de Tienda M&A.',
  robots: { index: false, follow: false },
}
export const viewport: Viewport = { themeColor: '#D9D3F2', width: 'device-width', initialScale: 1 }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="es-PE" className={`${texto.variable} ${titulo.variable}`}><body>{children}</body></html>
}
