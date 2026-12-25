import { useContext, useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { message, Page, Problem } from '../components/ui'
import { send, setToken, soils } from '../lib/api'
import { useAuth } from '../lib/auth'
import { LangContext, LANGS } from '../lib/i18n'
import type { Lang, User } from '../lib/types'

export default function Settings() {
  const { user, update, enter, leave } = useAuth(), { lang, setLang } = useContext(LangContext), go = useNavigate()
  const [regions, setRegions] = useState<string[]>([user!.region]), [note, setNote] = useState<Record<string, string>>({}), [e, setE] = useState<Record<string, string>>({})
  useEffect(() => { soils().then((s) => setRegions(s.map((x) => x.region))).catch(() => {}) }, [])
  const act = async (k: string, job: () => Promise<string>) => { setNote({}); setE({}); try { setNote({ [k]: await job() }) } catch (x) { setE({ [k]: message(x) }) } }
  const form = (k: string, job: (d: Record<string, string>) => Promise<string>) => (x: FormEvent<HTMLFormElement>) => { x.preventDefault(); const f = x.currentTarget; void act(k, async () => { const m = await job(Object.fromEntries(new FormData(f)) as Record<string, string>); if (k !== 'profile') f.reset(); return m }) }
  const msg = (k: string) => <div aria-live="polite">{note[k] && <p className="font-semibold text-leaf">{note[k]}</p>}{e[k] && <Problem>{e[k]}</Problem>}</div>
  return (
    <Page title="Settings" lead={user!.email}>
      <div className="grid max-w-4xl gap-12 md:grid-cols-2">
        <form className="panel space-y-4" onSubmit={form('profile', async (d) => { update(await send<User>('PATCH', '/api/me', { name: d.name, region: d.region })); return 'Profile saved' })}><h2 className="text-xl">Profile</h2>
          <label className="block font-medium">Name<input className="input mt-1 font-normal" name="name" defaultValue={user!.name} required maxLength={80} /></label>
          <label className="block font-medium">Region for soil advice<select key={regions.length} className="input mt-1 font-normal" name="region" defaultValue={user!.region}>{regions.map((r) => <option key={r}>{r}</option>)}</select></label><button className="btn btn-dark">Save profile</button>{msg('profile')}</form>
        <section className="panel space-y-4"><h2 className="text-xl">Language and privacy</h2>
          <label className="block font-medium">Language<select className="input mt-1 font-normal" value={lang} onChange={(x) => setLang(x.target.value as Lang)}>{LANGS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select><span className="text-sm font-normal text-soft">Menus and labels are translated. Disease advice is in English.</span></label>
          <label className="flex items-start gap-3"><input type="checkbox" className="mt-1.5 size-5 accent-field" checked={user!.save_photos} onChange={(x) => { const v = x.target.checked; void act('privacy', async () => { update(await send<User>('PATCH', '/api/me', { save_photos: v })); return v ? 'New scans will keep their photo' : 'New scans will be saved without a photo' }) }} /><span><span className="font-medium">Keep photos in my history</span><br /><span className="text-sm text-soft">When off, only the result is saved.</span></span></label>{msg('privacy')}</section>
        <form className="panel space-y-4" onSubmit={form('password', async (d) => { const r = await send<{ token: string; user: User }>('POST', '/api/me/password', d); setToken(r.token); enter(r.token, r.user); return 'Password changed. Other devices were logged out.' })}><h2 className="text-xl">Password</h2>
          <label className="block font-medium">Current password<input className="input mt-1 font-normal" type="password" name="current" autoComplete="current-password" required /></label><label className="block font-medium">New password<input className="input mt-1 font-normal" type="password" name="password" autoComplete="new-password" minLength={8} required /></label><button className="btn btn-dark">Change password</button>{msg('password')}</form>
        <form className="panel space-y-4" onSubmit={form('delete', async (d) => { await send('DELETE', '/api/me', d); leave(); go('/'); return '' })}><h2 className="text-xl">Delete account</h2><p>This removes your account, scans and photos for good.</p><label className="block font-medium">Password<input className="input mt-1 font-normal" type="password" name="password" autoComplete="current-password" required /></label><button className="btn btn-bad">Delete my account</button>{msg('delete')}</form>
      </div>
    </Page>
  )
}
