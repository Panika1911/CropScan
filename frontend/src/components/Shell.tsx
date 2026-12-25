import { BarChart3, BookOpen, History, Menu, ScanLine, X } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { LangContext, LANGS, useT, type Key } from '../lib/i18n'
import { useContext } from 'react'
import type { Lang } from '../lib/types'

const MAIN: [string, Key, typeof ScanLine][] = [['/scan', 'scan', ScanLine], ['/history', 'history', History], ['/dashboard', 'dashboard', BarChart3], ['/diseases', 'library', BookOpen]]
const MORE: [string, Key][] = [['/field', 'field'], ['/weather', 'weather'], ['/model', 'about']]

export default function Shell({ children }: { children: ReactNode }) {
  const t = useT(), { user, leave } = useAuth(), { lang, setLang } = useContext(LangContext)
  const [open, setOpen] = useState(false), { pathname } = useLocation(), go = useNavigate()
  useEffect(() => setOpen(false), [pathname])
  const extra: [string, Key][] = [...MORE, ...(user?.is_admin ? [['/admin', 'admin'] as [string, Key]] : []), ...(user ? [['/settings', 'settings'] as [string, Key]] : [])]
  const link = ({ isActive }: { isActive: boolean }) => `whitespace-nowrap border-b-2 py-1 text-[.95rem] font-medium ${isActive ? 'border-sun text-white' : 'border-transparent text-white/80 hover:text-white'}`
  const account = user
    ? <button className="btn min-h-11 border border-white/40 text-white hover:bg-white/10" onClick={() => { leave(); go('/') }}>{t('logout')}</button>
    : <Link className="btn min-h-11 border border-white/40 text-white hover:bg-white/10" to="/login">{t('login')}</Link>
  const language = (
    <select aria-label="Language" value={lang} onChange={(e) => setLang(e.target.value as Lang)} className="min-h-11 rounded-lg border border-white/40 bg-field px-2 text-white">
      {LANGS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
    </select>
  )
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-sun focus:p-3">Skip to content</a>
      <header className="safe-top sticky top-0 z-30 bg-field text-white">
        <div className="wrap flex h-16 items-center gap-6">
          <Link to="/" className="flex items-center gap-2 font-display text-xl font-bold"><img src="/icon.svg" alt="" className="size-9" />CropScan</Link>
          <nav aria-label="Main" className="hidden flex-1 items-center gap-4 xl:gap-5 lg:flex">
            {[...MAIN.map(([to, k]) => [to, k] as [string, Key]), ...extra].map(([to, k]) => <NavLink key={to} to={to} className={link}>{t(k)}</NavLink>)}
          </nav>
          <div className="ml-auto hidden items-center gap-3 lg:flex">{language}{account}</div>
          <button className="ml-auto inline-flex min-h-11 items-center gap-2 px-2 lg:hidden" aria-expanded={open} aria-controls="more" onClick={() => setOpen(!open)}>{open ? <X aria-hidden /> : <Menu aria-hidden />}{t('menu')}</button>
        </div>
        {open && (
          <div id="more" className="wrap grid gap-1 border-t border-white/20 pb-5 pt-3 lg:hidden">
            {[...MAIN.map(([to, k]) => [to, k] as [string, Key]), ...extra].map(([to, k]) => <NavLink key={to} to={to} className="py-2.5 text-lg">{t(k)}</NavLink>)}
            <div className="mt-3 flex gap-3">{language}{account}</div>
          </div>
        )}
      </header>
      <main id="main" className="flex-1 pb-20 lg:pb-0">{children}</main>
      <footer className="hidden border-t border-line py-8 text-sm text-soft lg:block"><Credits /></footer>
      <nav aria-label="Quick" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-line safe-bottom bg-white lg:hidden">
        {MAIN.map(([to, k, Icon]) => (
          <NavLink key={to} to={to} className={({ isActive }) => `flex min-h-15 flex-col items-center justify-center gap-0.5 text-xs ${isActive ? 'font-bold text-field shadow-[inset_0_3px_0_var(--color-sun)]' : 'text-soft'}`}><Icon className="size-5" aria-hidden />{t(k)}</NavLink>
        ))}
      </nav>
    </div>
  )
}
export const Credits = () => (
  <div className="wrap grid gap-2 sm:grid-cols-2">
    <p>Final year B.E. project by Eram Iqbal, Shifa Hani and Mohammed Danish, guided by Asst. Prof. Deepashree. Department of CSE, Ghousia College of Engineering, Ramanagara.</p>
    <p>AI guidance only. Confirm with an agriculture officer or Krishi Vigyan Kendra before spraying. Leaf photos: PlantVillage dataset.</p>
  </div>
)
