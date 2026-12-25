import { Camera as Cam, ImageUp, ScanLine } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Camera from '../components/Camera'
import ResultView from '../components/ResultView'
import { message, Page, Problem } from '../components/ui'
import { diseases, soils } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useT } from '../lib/i18n'
import { analyze, openPhoto } from '../lib/leaf'
import { buzz } from '../lib/device'
import type { Result } from '../lib/types'

const SAMPLES = [['tomato', 'Tomato leaf'], ['potato', 'Potato leaf'], ['corn', 'Corn leaf'], ['apple', 'Apple leaf']]
type Shot = { canvas: HTMLCanvasElement; url: string; source: string; name: string }

export default function Scan() {
  const t = useT(), { user } = useAuth(), file = useRef<HTMLInputElement>(null), out = useRef<HTMLDivElement>(null)
  const [cam, setCam] = useState<'photo' | 'live' | null>(null), [shot, setShot] = useState<Shot | null>(null)
  const [crop, setCrop] = useState(''), [region, setRegion] = useState(user?.region ?? 'Karnataka')
  const [crops, setCrops] = useState<string[]>([]), [regions, setRegions] = useState<string[]>(['Karnataka'])
  const [state, setState] = useState<'idle' | 'busy' | 'slow'>('idle'), [error, setError] = useState<{ text: string; code?: string } | null>(null), [r, setR] = useState<Result | null>(null)

  useEffect(() => { if (user) setRegion(user.region) }, [user])
  useEffect(() => { diseases().then((d) => setCrops([...new Set(d.map((x) => x.crop))].sort())).catch(() => {}); soils().then((s) => setRegions(s.map((x) => x.region))).catch(() => {}) }, [])
  useEffect(() => { if (r) out.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }, [r])

  const accept = (canvas: HTMLCanvasElement, source: string, name: string) => { const s = { canvas, url: canvas.toDataURL('image/jpeg', 0.85), source, name }; setShot(s); setR(null); setError(null); return s }
  const open = async (blob: Blob, source: string, name: string) => {
    setError(null)
    try { accept(await openPhoto(blob), source, name) } catch (e) { setError({ text: message(e) }) }
  }
  const run = async (s = shot, force = false) => {
    if (!s) return
    setState('busy'); setError(null); setR(null)
    const timer = setTimeout(() => setState('slow'), 5000)
    try { setR(await analyze(s.canvas, { crop, region, source: s.source, force })); buzz() }
    catch (e) { setError({ text: message(e), code: (e as { code?: string }).code })
    } finally { clearTimeout(timer); setState('idle') }
  }
  const pick = [['take', Cam, () => setCam('photo')], ['choose', ImageUp, () => file.current?.click()], ['live', ScanLine, () => setCam('live')]] as const
  const busy = state !== 'idle'
  return (
    <Page title={t('scanTitle')} lead={t('scanHint')}>
      {cam && <Camera live={cam === 'live'} crop={crop} onClose={() => setCam(null)} onShot={(c) => { const live = cam === 'live'; setCam(null); const s = accept(c, live ? 'live' : 'camera', live ? 'Live scan' : 'Camera photo'); if (live) void run(s) }} />}
      <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" hidden data-testid="file" onChange={(e) => { const f = e.target.files?.[0]; if (f) void open(f, 'upload', f.name); e.target.value = '' }} />
      <div className="grid items-start gap-10 lg:grid-cols-[22rem_1fr]">
        <div className="space-y-5 lg:sticky lg:top-24" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) void open(f, 'upload', f.name) }}>
          {shot
            ? <div><div className="relative overflow-hidden rounded-lg bg-field"><img src={shot.url} alt="Selected leaf" className="mx-auto max-h-96 object-contain" />{busy && <div className="absolute inset-x-0 h-1 bg-sun shadow-[0_0_24px_6px_var(--color-sun)]" style={{ animation: 'sweep 1.6s ease-in-out infinite alternate' }} />}</div><p className="mt-1 truncate text-sm text-soft">{shot.name}</p></div>
            : <div className="grid gap-3">{pick.map(([k, Icon, fn], i) => <button key={k} onClick={fn} className={`btn min-h-16 justify-start text-lg ${i === 0 ? 'btn-dark' : 'btn-line'}`}><Icon className="size-6" aria-hidden />{t(k)}</button>)}</div>}
          <div className="grid gap-3">
            <label className="block"><span className="mb-1 block font-medium">{t('crop')}</span><select className="input" value={crop} onChange={(e) => setCrop(e.target.value)}><option value="">{t('anyCrop')}</option>{crops.map((c) => <option key={c}>{c}</option>)}</select></label>
            <label className="block"><span className="mb-1 block font-medium">{t('region')}</span><select className="input" value={region} onChange={(e) => setRegion(e.target.value)}>{regions.map((c) => <option key={c}>{c}</option>)}</select></label>
          </div>
          {!shot && <Link to="/field" className="block font-semibold underline">Check a whole field with several leaves</Link>}
          {shot && <div className="grid gap-3"><button className="btn btn-main min-h-14 text-lg" disabled={busy} onClick={() => run()}>{busy ? t('analyzing') : t('analyze')}</button><button className="btn btn-line" disabled={busy} onClick={() => { setShot(null); setR(null); setError(null) }}>{t('retake')}</button></div>}
          <p role="status" className="text-sm text-soft">{state === 'slow' && 'The server is waking up. This can take about a minute the first time.'}</p>
          {error && <Problem><p>{error.text}</p>{error.code === 'no_leaf' && <button className="mt-2 font-semibold underline" onClick={() => run(shot, true)}>Analyze it anyway</button>}</Problem>}
        </div>
        <div ref={out} className="min-w-0 scroll-mt-24">
          {r ? <ResultView r={r} /> : (
            <section><h2 className="text-xl">No leaf nearby? Try one of these</h2>
              <p className="mt-1 text-soft">Real photos the model never saw in training.</p>
              <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">{SAMPLES.map(([id, name]) => <button key={id} className="text-left font-medium hover:underline" onClick={async () => open(await (await fetch(`/samples/${id}.jpg`)).blob(), 'sample', name)}><img src={`/samples/${id}.jpg`} alt="" className="mb-2 aspect-square w-full rounded-lg object-cover" />{name}</button>)}</div>
            </section>)}
        </div>
      </div>
    </Page>
  )
}
