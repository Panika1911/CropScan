import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { message, Problem } from '../components/ui'
import { send } from '../lib/api'
import { useAuth } from '../lib/auth'
import type { User } from '../lib/types'

type Mode = 'login' | 'register' | 'recover'
const TEXT = { login: ['Log in', 'Log in'], register: ['Create an account', 'Create account'], recover: ['Reset your password', 'Set new password'] }
export function RecoveryCode({ code, onDone }: { code: string; onDone: () => void }) {
  const [copied, setCopied] = useState(false)
  return <div className="space-y-4"><h1 className="text-3xl">Save your recovery code</h1><p>If you forget your password, this code is the only way to set a new one. It is shown once.</p><p className="rounded-lg border-2 border-dashed border-field bg-white p-4 text-center font-display text-2xl font-bold tracking-wide" data-testid="code">{code}</p><div className="flex flex-wrap gap-3"><button className="btn btn-line" onClick={() => navigator.clipboard?.writeText(code).then(() => setCopied(true))}>{copied ? 'Copied' : 'Copy code'}</button><button className="btn btn-main" onClick={onDone}>I have saved it</button></div></div>
}
export default function Login() {
  const { user, enter } = useAuth(), go = useNavigate(), to = (useLocation().state as { from?: string } | null)?.from ?? '/dashboard'
  const [mode, setMode] = useState<Mode>('login'), [busy, setBusy] = useState(false), [e, setE] = useState(''), [code, setCode] = useState('')
  if (code) return <div className="mx-auto max-w-md px-4 py-14"><RecoveryCode code={code} onDone={() => go(to, { replace: true })} /></div>
  if (user) return <Navigate to={to} replace />
  const submit = async (x: FormEvent<HTMLFormElement>) => {
    x.preventDefault(); setBusy(true); setE('')
    const body = Object.fromEntries(new FormData(x.currentTarget))
    try { const r = await send<{ token: string; user: User; recovery_code?: string }>('POST', `/api/auth/${mode}`, body); if (r.recovery_code) setCode(r.recovery_code); enter(r.token, r.user) }
    catch (y) { setE(message(y)) } finally { setBusy(false) }
  }
  const swap = (m: Mode) => { setMode(m); setE('') }
  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <h1 className="text-3xl">{TEXT[mode][0]}</h1><p className="mt-2 text-soft">{mode === 'recover' ? 'Use the recovery code you saved when you created the account.' : 'An account keeps your scan history and dashboard. Scanning works without one.'}</p>
      <form className="mt-6 space-y-4" onSubmit={submit}>
        {mode === 'register' && <label className="block font-medium">Name<input className="input mt-1 font-normal" name="name" autoComplete="name" required maxLength={80} /></label>}
        <label className="block font-medium">Email<input className="input mt-1 font-normal" name="email" type="email" autoComplete="email" required /></label>
        {mode === 'recover' && <label className="block font-medium">Recovery code<input className="input mt-1 font-normal" name="recovery_code" autoComplete="off" required placeholder="XXXX-XXXX-XXXX-XXXX" /></label>}
        <label className="block font-medium">{mode === 'recover' ? 'New password' : 'Password'}<input className="input mt-1 font-normal" name="password" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} minLength={mode === 'login' ? 1 : 8} required />{mode !== 'login' && <span className="text-sm font-normal text-soft">At least 8 characters</span>}</label>
        {e && <Problem>{e}</Problem>}<button className="btn btn-main w-full" disabled={busy}>{busy ? 'One moment…' : TEXT[mode][1]}</button>
      </form>
      <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 font-semibold underline">{(['login', 'register', 'recover'] as Mode[]).filter((m) => m !== mode).map((m) => <button key={m} className="min-h-11" onClick={() => swap(m)}>{m === 'login' ? 'Log in' : m === 'register' ? 'Create an account' : 'Forgot password'}</button>)}</div>
    </div>
  )
}
