import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { loadModel, openPhoto, predictOffline } from '../lib/leaf'
import type { Result } from '../lib/types'
import { message, pct, Problem } from './ui'

const LEAVES = [['tomato', 'Tomato'], ['potato', 'Potato'], ['corn', 'Corn'], ['apple', 'Apple']]
/** Runs the real network inside the visitor's browser. */
export default function TryLive() {
  const [id, setId] = useState('tomato'), [state, setState] = useState<'idle' | 'loading' | 'reading' | 'done'>('idle'), [r, setR] = useState<Result | null>(null), [e, setE] = useState(''), job = useRef(0)
  const [grown, setGrown] = useState(false)
  useEffect(() => { setGrown(false); if (!r) return; const f = requestAnimationFrame(() => requestAnimationFrame(() => setGrown(true))); return () => cancelAnimationFrame(f) }, [r])
  const run = async (leaf: string) => {
    const me = ++job.current
    setId(leaf); setR(null); setE(''); setState('loading')
    try {
      const [blob] = await Promise.all([fetch(`/samples/${leaf}.jpg`).then((x) => x.blob()), loadModel()])
      if (me !== job.current) return
      setState('reading')
      const [res] = await Promise.all([openPhoto(blob).then((c) => predictOffline(c, '', 'Karnataka', 'sample')), new Promise((ok) => setTimeout(ok, 900))])
      if (me === job.current) { setR(res); setState('done') }
    } catch (x) { if (me === job.current) { setE(message(x)); setState('idle') } }
  }
  return (
    <div className="grid items-center gap-8 lg:grid-cols-[1fr_1.05fr] lg:gap-14">
      <div>
        <div className="relative aspect-square overflow-hidden rounded-lg bg-field">
          <img src={`/samples/${id}.jpg`} alt={`${id} leaf`} className="size-full object-cover" />
          {r?.heatmap && <img src={r.heatmap} alt="Heat map of where the model looked" className="absolute inset-0 size-full object-cover" style={{ animation: 'wipe .9s ease-out both' }} />}
          {(state === 'reading' || state === 'loading') && <div className="absolute inset-x-0 h-0.5 bg-sun shadow-[0_0_28px_8px_var(--color-sun)]" style={{ animation: 'sweep 1.1s ease-in-out infinite alternate' }} />}
        </div>
        <div className="mt-3 grid grid-cols-4 gap-3" role="group" aria-label="Choose a leaf">{LEAVES.map(([k, n]) => <button key={k} aria-pressed={id === k} onClick={() => run(k)} className={`overflow-hidden rounded-md border-3 text-sm font-semibold ${id === k ? 'border-sun' : 'border-transparent hover:border-white/50'}`}><img src={`/samples/${k}.jpg`} alt="" className="aspect-square w-full object-cover" /><span className="block bg-field-2 py-1">{n}</span></button>)}</div>
      </div>
      <div aria-live="polite" className="min-h-80">
        {e && <Problem>{e}</Problem>}
        {!r ? <>
          <h2 className="text-3xl sm:text-5xl">Watch it think, right here</h2>
          <p className="mt-4 max-w-prose text-lg text-white/85">Pick a leaf. The full 38-class network downloads once and runs inside your browser, so nothing is sent to a server.</p>
          <button className="btn btn-main mt-7 min-h-14 px-7 text-lg" disabled={state !== 'idle'} onClick={() => run(id)}>{state === 'loading' ? 'Loading the network…' : state === 'reading' ? 'Reading the leaf…' : 'Run the AI on this leaf'}</button>
          <p className="mt-3 text-white/70">First run downloads about 13 MB.</p>
        </> : <>
          <p className="text-white/75">Answered in {r.metrics.inference_ms} ms on this device</p>
          <h2 className="mt-1 text-3xl text-sun sm:text-5xl">{r.disease_name}</h2>
          <ol className="mt-6 space-y-3">{r.top5.map((m) => <li key={m.class}><div className="flex justify-between gap-4"><span>{m.crop}: {m.disease}</span><span className="tabular-nums">{pct(m.confidence, 2)}</span></div><div className="mt-1 h-2 rounded-full bg-white/15"><div className="h-full rounded-full bg-sun transition-[width] duration-1000 ease-out" style={{ width: grown ? `max(3px, ${pct(m.confidence, 2)})` : 0 }} /></div></li>)}</ol>
          <p className="mt-6 max-w-prose text-lg">{r.recommendation}</p>
          <Link to="/scan" className="btn btn-main mt-6 min-h-14 px-7 text-lg">Scan your own leaf</Link>
        </>}
      </div>
    </div>
  )
}
