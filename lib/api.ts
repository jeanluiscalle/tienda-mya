import type { DatosSesion } from '@/lib/dominio'

export class ErrorApi extends Error {
  constructor(mensaje: string, readonly estado: number) { super(mensaje) }
}

/** Llama a una acción de la API en PHP. Lanza ErrorApi con un mensaje que se puede mostrar. */
export const api = async <T = unknown,>(accion: string, datos: object = {}): Promise<T> => {
  let r: Response
  try {
    r = await fetch(`/api/?a=${accion}`, {
      method: 'POST', credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'X-MYA': '1' },
      body: JSON.stringify(datos),
    })
  } catch {
    throw new ErrorApi('Sin conexión. Revisa tu internet e inténtalo otra vez.', 0)
  }
  let j: { data?: T; error?: string } | null = null
  try { j = await r.json() } catch { /* página de error del hosting */ }
  if (!r.ok || !j || j.error) {
    if (r.status === 401 && accion !== 'entrar') location.replace('/login/')
    throw new ErrorApi(j?.error ?? 'El servidor no respondió bien. Inténtalo otra vez.', r.status)
  }
  return j.data as T
}

export const mensajeDe = (e: unknown) => (e instanceof ErrorApi ? e.message : 'Ocurrió un error. Recarga la página.')
export type { DatosSesion }
