import { AlertTriangle } from 'lucide-react'
import type { ReactNode } from 'react'
import { useT } from '../lib/i18n'
import type { Severity } from '../lib/types'

export const Loading = ({ text = 'Loading…' }: { text?: string }) => <p role="status" className="wrap py-16 text-soft">{text}</p>
export const Problem = ({ children }: { children: ReactNode }) => (
  <div role="alert" className="flex gap-3 rounded-lg border border-rust/40 bg-[#fbeeec] p-3 text-[#7d231a]"><AlertTriangle className="mt-0.5 size-5 shrink-0" aria-hidden /><div className="min-w-0">{children}</div></div>
)
export const Page = ({ title, lead, action, children }: { title: string; lead?: string; action?: ReactNode; children: ReactNode }) => (
  <div className="wrap py-8 sm:py-12">
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4"><div><h1 className="text-3xl sm:text-4xl">{title}</h1>{lead && <p className="mt-2 max-w-2xl text-soft">{lead}</p>}</div>{action}</div>
    {children}
  </div>
)
const TONE: Record<Severity, string> = { None: 'bg-sprout text-field', Mild: 'bg-sprout text-field', Moderate: 'bg-[#fbe3b0] text-[#6b3f00]', Severe: 'bg-rust text-white' }
export function Level({ value }: { value: Severity }) { const t = useT(); return <span className={`inline-block rounded px-2 py-0.5 text-sm font-semibold ${TONE[value]}`}>{t(value)}</span> }
export const pct = (v: number, d = 0) => `${(v * 100).toFixed(d)}%`
export const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })
export const message = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong. Try again.')
