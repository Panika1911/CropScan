import { useCallback, useEffect, useState } from 'react'
import { Daily, Performance, Ranked, Stat } from '../components/charts'
import { Loading, message, Page, pct, Problem, when } from '../components/ui'
import { get, send } from '../lib/api'
import { useAuth } from '../lib/auth'
import type { Analytics, Score, User } from '../lib/types'

type Overview = Analytics & { users: number; guest_scans: number; uptime_s: number; database: string; model: { name: string; classes: number; size_mb: number; test: Score; doctest: Score } }
export default function Admin() {
  const { user } = useAuth(), [d, setD] = useState<Overview | null>(null), [us, setUs] = useState<User[]>([]), [e, setE] = useState(''), [ask, setAsk] = useState<number | null>(null)
  const load = useCallback(() => Promise.all([get<Overview>('/api/admin/overview').then(setD), get<User[]>('/api/admin/users').then(setUs)]).catch((x) => setE(message(x))), [])
  useEffect(() => { void load() }, [load])
  const act = async (job: Promise<unknown>) => { setE(''); setAsk(null); try { await job } catch (x) { setE(message(x)) } await load() }
  if (!d) return e ? <Page title="Admin"><Problem>{e}</Problem></Page> : <Loading />
  const up = d.uptime_s < 3600 ? `${Math.ceil(d.uptime_s / 60)} min` : `${(d.uptime_s / 3600).toFixed(1)} h`
  return (
    <Page title="Admin" lead="Usage across all accounts. Guest scans count here as numbers only, without photos.">
      {e && <Problem>{e}</Problem>}
      <dl className="grid grid-cols-2 gap-6 sm:grid-cols-4"><Stat label="Users" value={d.users} /><Stat label="All scans" value={d.total} /><Stat label="Guest scans" value={d.guest_scans} /><Stat label="Server up for" value={up} /></dl>
      <div className="mt-10 grid gap-10 md:grid-cols-2"><Daily data={d.daily} />{d.diseases.length > 0 && <Ranked title="Diseases found most" data={d.diseases} />}{d.regions.length > 0 && <Ranked title="Diseased scans by region" data={d.regions} />}
        <section className="panel"><h3 className="text-lg">Model in use</h3><table className="mt-3 w-full text-left"><tbody>{[['Network', d.model.name], ['Classes', d.model.classes], ['File size', `${d.model.size_mb} MB`], ['Accuracy, clean photos', pct(d.model.test.accuracy, 1)], ['Accuracy, field photos', pct(d.model.doctest.accuracy, 1)], ['Database', d.database]].map(([a, b]) => <tr key={a} className="border-b border-line"><th className="py-2 font-medium">{a}</th><td className="text-right">{b}</td></tr>)}</tbody></table></section></div>
      <h2 className="mt-14 text-2xl">Users</h2>
      <div className="mt-4 overflow-x-auto"><table className="w-full min-w-2xl text-left"><thead><tr className="border-b-2 border-field"><th className="py-2">Name</th><th>Email</th><th>Joined</th><th>Scans</th><th>Role</th><th /></tr></thead><tbody>{us.map((u) => <tr key={u.id} className="border-b border-line"><td className="py-3 pr-3 font-medium">{u.name}</td><td className="pr-3">{u.email}</td><td className="pr-3">{when(u.created)}</td><td>{u.scans}</td><td>{u.is_admin ? 'Admin' : 'Farmer'}</td><td className="text-right">{u.id !== user!.id && (ask === u.id ? <span className="inline-flex gap-2"><button className="btn btn-bad min-h-10 px-3" onClick={() => act(send('DELETE', `/api/admin/users/${u.id}`))}>Delete user and scans</button><button className="btn btn-line min-h-10 px-3" onClick={() => setAsk(null)}>Keep</button></span> : <span className="inline-flex gap-2"><button className="btn btn-line min-h-10 px-3" onClick={() => act(send('PATCH', `/api/admin/users/${u.id}`, { is_admin: !u.is_admin }))}>{u.is_admin ? 'Remove admin' : 'Make admin'}</button><button className="btn btn-bad min-h-10 px-3" onClick={() => setAsk(u.id)}>Delete</button></span>)}</td></tr>)}</tbody></table></div>
      {d.performance.series.length > 0 && <Performance p={d.performance} />}
    </Page>
  )
}
