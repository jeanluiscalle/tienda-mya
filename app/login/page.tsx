'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { api, mensajeDe } from '@/lib/api'
import type { DatosSesion } from '@/lib/dominio'

export default function Login() {
  const router = useRouter()
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)
  // Con la sesión abierta (o en la demostración) no hace falta volver a ingresar.
  useEffect(() => { api<DatosSesion>('sesion').then((s) => { if (s.usuario) router.replace('/panel/') }).catch(() => null) }, [router])
  return (
    <main className="login">
      <form onSubmit={async (e) => {
        e.preventDefault()
        const d = Object.fromEntries(new FormData(e.currentTarget))
        setError(''); setOcupado(true)
        try {
          const s = await api<DatosSesion>('entrar', d)
          router.replace(s.usuario?.rol === 'admin' ? '/panel/' : '/vender/')
        } catch (x) { setError(mensajeDe(x)); setOcupado(false) }
      }}>
        <img src="/logo.webp" alt="Tienda M&A" width={190} height={190} />
        <h1>Administra tu tienda</h1>
        <label className="campo"><span>Correo</span><input name="email" type="email" autoComplete="username" required autoFocus /></label>
        <label className="campo"><span>Contraseña</span><input name="clave" type="password" autoComplete="current-password" required /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn pri" disabled={ocupado}>{ocupado ? 'Entrando…' : 'Entrar'}</button>
      </form>
    </main>
  )
}
