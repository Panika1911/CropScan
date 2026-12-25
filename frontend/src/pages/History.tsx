import { Download, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import ResultView from '../components/ResultView'
import { Level, Loading, message, Page, pct, Problem, when } from '../components/ui'
import { diseases, download, get, send } from '../lib/api'
import type { Result, ScanRow } from '../lib/types'

type List = { items: ScanRow[]; total: number; page: number; pages: number }
export default function History() {
  const [q, setQ] = useSearchParams(), id = q.get('scan')
  const [crop, setCrop] = useState(''), [status, setStatus] = useState(''), [page, setPage] = useState(1), [crops, setCrops] = useState<string[]>([])
  const [d, setD] = useState<List | null>(null), [one, setOne] = useState<Result | null>(null), [e, setE] = useState(''), [ask, setAsk] = useState<number | null>(null)
  const load = useCallback(() => get<List>(`/api/scans?page=${page}&crop=${encodeURIComponent(crop)}&status=${status}`).then(setD, (x) => setE(message(x))), [page, crop, status])
  useEffect(() => { void load() }, [load])
  useEffect(() => { diseases().then((x) => setCrops([...new Set(x.map((y) => y.crop))].sort())).catch(() => {}) }, [])
  useEffect(() => { setOne(null); if (id) get<Result>(`/api/scans/${id}`).then(setOne, (x) => setE(message(x))) }, [id])
  const remove = async (n: number) => { try { await send('DELETE', `/api/scans/${n}`); setAsk(null); await load() } catch (x) { setE(message(x)) } }
  if (id) return <div className="wrap py-8"><button className="btn btn-line mb-8" onClick={() => { setE(''); setQ({}) }}>Back to history</button>{e ? <Problem>{e}</Problem> : one ? <ResultView r={one} /> : <Loading />}</div>
  return (
    <Page title="History" lead="Every leaf you scanned while logged in." action={!!d?.total && <button className="btn btn-line" onClick={() => download('/api/scans/export.csv', 'cropscan-history.csv').catch((x) => setE(message(x)))}><Download className="size-5" aria-hidden />Download CSV</button>}>
      <div className="mb-6 grid max-w-lg grid-cols-2 gap-3">
        <select aria-label="Filter by crop" className="input" value={crop} onChange={(x) => { setCrop(x.target.value); setPage(1) }}><option value="">All crops</option>{crops.map((c) => <option key={c}>{c}</option>)}</select>
        <select aria-label="Filter by health" className="input" value={status} onChange={(x) => { setStatus(x.target.value); setPage(1) }}><option value="">All results</option><option value="diseased">Diseased</option><option value="healthy">Healthy</option></select>
      </div>
      {e && <Problem>{e}</Problem>}
      {!d ? !e && <Loading /> : d.items.length === 0 ? <p className="panel">{crop || status ? 'No scans match these filters.' : <>Nothing here yet. <Link className="font-semibold underline" to="/scan">Scan a leaf</Link> to start your history.</>}</p> : (
        <ul className="divide-y divide-line border-y border-line">{d.items.map((s) => (
          <li key={s.id} className="flex items-center gap-4 py-3">
            {s.thumb ? <img src={s.thumb} alt="" className="size-16 shrink-0 rounded-md object-cover" /> : <div className="grid size-16 shrink-0 place-items-center rounded-md bg-sprout text-xs text-soft">No photo</div>}
            <button className="min-w-0 flex-1 text-left" onClick={() => setQ({ scan: String(s.id) })}><span className="block font-semibold hover:underline">{s.crop}: {s.disease}</span><span className="text-sm text-soft">{when(s.created)}, {s.region}</span></button>
            <span className="hidden text-right tabular-nums sm:block">{pct(s.confidence, 1)}</span><Level value={s.severity} />
            {ask === s.id ? <span className="flex gap-2"><button className="btn btn-bad min-h-11 px-3" onClick={() => remove(s.id)}>Delete</button><button className="btn btn-line min-h-11 px-3" onClick={() => setAsk(null)}>Keep</button></span> : <button aria-label={`Delete scan of ${s.crop}`} className="grid size-11 place-items-center text-soft hover:text-rust" onClick={() => setAsk(s.id)}><Trash2 className="size-5" aria-hidden /></button>}
          </li>))}</ul>)}
      {d && d.pages > 1 && <div className="mt-6 flex items-center gap-4"><button className="btn btn-line" disabled={page <= 1} onClick={() => setPage(page - 1)}>Newer</button><span>Page {d.page} of {d.pages}</span><button className="btn btn-line" disabled={page >= d.pages} onClick={() => setPage(page + 1)}>Older</button></div>}
    </Page>
  )
}
