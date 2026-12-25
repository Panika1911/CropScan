import { Capacitor } from '@capacitor/core'
import type { Disease, Evaluation, Result, Soil } from './types'

export const API = (import.meta.env.VITE_API_URL || 'http://localhost:5001').replace(/\/+$/, '')

export class ApiError extends Error {
  status: number; code: string
  constructor(message: string, status: number, code: string) { super(message); this.status = status; this.code = code }
}

const KEY = 'cropscan.token'
let token: string | null = null
try { token = localStorage.getItem(KEY) } catch { /* private mode */ }
export const getToken = () => token
export function setToken(t: string | null) {
  token = t
  try { if (t) localStorage.setItem(KEY, t); else localStorage.removeItem(KEY) } catch { /* private mode */ }
}

async function call(path: string, init: RequestInit = {}, ms = 90000): Promise<Response> {
  const headers = new Headers(init.headers)
  if (token) headers.set('Authorization', `Bearer ${token}`)
  if (typeof init.body === 'string') headers.set('Content-Type', 'application/json')
  let r: Response
  try { r = await fetch(API + path, { ...init, headers, signal: AbortSignal.timeout(ms) }) }
  catch { throw new ApiError('The server could not be reached. Check your internet and try again.', 0, 'offline') }
  if (!r.ok) {
    const d = await r.json().catch(() => ({}))
    if (r.status === 401 && d.code === 'session_ended') { setToken(null); window.dispatchEvent(new Event('session-ended')) }
    throw new ApiError(d.error || 'The server had a problem. Try again.', r.status, d.code || (r.status >= 502 ? 'offline' : 'error'))
  }
  return r
}

export const get = <T,>(p: string) => call(p).then((r) => r.json() as Promise<T>)
export const send = async <T,>(method: string, p: string, body?: unknown): Promise<T> => {
  const r = await call(p, { method, body: body === undefined ? undefined : JSON.stringify(body) })
  return (r.status === 204 ? undefined : await r.json()) as T
}
export async function predict(image: Blob, o: { crop: string; region: string; source: string; force?: boolean }) {
  const f = new FormData()
  f.append('image', image, 'leaf.jpg')
  for (const k of ['crop', 'region', 'source'] as const) if (o[k]) f.append(k, o[k])
  if (o.force) f.append('force', '1')
  return (await call('/api/predict', { method: 'POST', body: f })).json() as Promise<Result>
}
/** Inside the mobile app a file cannot be downloaded like on a website, so open the phone's save and share sheet. */
async function shareFile(blob: Blob, name: string) {
  const [{ Filesystem, Directory }, { Share }] = await Promise.all([import('@capacitor/filesystem'), import('@capacitor/share')])
  const data = await new Promise<string>((ok, no) => { const f = new FileReader(); f.onload = () => ok((f.result as string).split(',')[1]); f.onerror = no; f.readAsDataURL(blob) })
  const { uri } = await Filesystem.writeFile({ path: name, data, directory: Directory.Cache })
  await Share.share({ title: name, files: [uri] }).catch(() => { /* closed by the user */ })
}
export async function download(path: string, name: string, body?: unknown) {
  const r = await call(path, body ? { method: 'POST', body: JSON.stringify(body) } : {})
  const blob = await r.blob()
  if (Capacitor.isNativePlatform()) return shareFile(blob, name)
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob); a.download = name; a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
/** Free Render servers sleep. Pinging early means the server is awake by the time a photo is ready. */
export const wake = () => fetch(API + '/api/health').then((r) => r.ok).catch(() => false)

const cache: Record<string, Promise<unknown>> = {}
function data<T>(name: string): Promise<T> {
  return (cache[name] ??= fetch(`/data/${name}.json`).then((r) => { if (!r.ok) throw new Error(name); return r.json() }).catch((e) => { delete cache[name]; throw e })) as Promise<T>
}
export const diseases = () => data<Disease[]>('diseases')
export const soils = () => data<Soil[]>('soil')
export const evaluation = () => data<Evaluation>('evaluation')
