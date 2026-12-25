import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { get, getToken, send, setToken, wake } from './api'
import { LangContext } from './i18n'
import type { Lang, User } from './types'

type Auth = { user: User | null; ready: boolean; enter: (token: string, u: User) => void; leave: () => void; update: (u: User) => void }
const Ctx = createContext<Auth>(null!)
export const useAuth = () => useContext(Ctx)

export function Providers({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [ready, setReady] = useState(!getToken())
  const [lang, setL] = useState<Lang>(() => { try { return (localStorage.getItem('cropscan.lang') as Lang) || 'en' } catch { return 'en' } })
  const setLang = useCallback((l: Lang) => { setL(l); try { localStorage.setItem('cropscan.lang', l) } catch { /* private mode */ } }, [])
  useEffect(() => { document.documentElement.lang = lang }, [lang])
  useEffect(() => {
    if (getToken()) get<User>('/api/me').then(setUser).catch(() => {}).finally(() => setReady(true))
    else void wake()
    const end = () => setUser(null)
    window.addEventListener('session-ended', end)
    return () => window.removeEventListener('session-ended', end)
  }, [])
  const auth = useMemo<Auth>(() => ({
    user, ready, update: setUser,
    enter: (t, u) => { setToken(t); setUser(u); setLang(u.language === 'en' ? lang : u.language) },
    leave: () => { setToken(null); setUser(null) },
  }), [user, ready, lang, setLang])
  const chooseLang = useCallback((l: Lang) => { setLang(l); if (user) send<User>('PATCH', '/api/me', { language: l }).then(setUser).catch(() => {}) }, [user, setLang])
  return <LangContext.Provider value={{ lang, setLang: chooseLang }}><Ctx.Provider value={auth}>{children}</Ctx.Provider></LangContext.Provider>
}
