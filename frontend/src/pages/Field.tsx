import { Camera as Cam, ImagePlus } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import Camera from '../components/Camera'
import ResultView from '../components/ResultView'
import { Stat } from '../components/charts'
import { Level, message, Page, pct, Problem } from '../components/ui'
import { diseases, soils } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useT } from '../lib/i18n'
import { analyze, openPhoto } from '../lib/leaf'
import type { Result } from '../lib/types'

type Leaf = { id: number; canvas: HTMLCanvasElement; url: string; r?: Result; error?: string }
const MAX = 12
export default function Field() {
  const t = useT(), { user } = useAuth(), file = useRef<HTMLInputElement>(null), next = useRef(1)
  const [leaves, setLeaves] = useState<Leaf[]>([]), [cam, setCam] = useState(false), [busy, setBusy] = useState(0), [e, setE] = useState(''), [open, setOpen] = useState<Leaf | null>(null)
  const [crop, setCrop] = useState(''), [region, setRegion] = useState(user?.region ?? 'Karnataka'), [crops, setCrops] = useState<string[]>([]), [regions, setRegions] = useState<string[]>([region])
  useEffect(() => { diseases().then((d) => setCrops([...new Set(d.map((x) => x.crop))].sort())).catch(() => {}); soils().then((s) => setRegions(s.map((x) => x.region))).catch(() => {}) }, [])
  const add = (c: HTMLCanvasElement) => setLeaves((l) => (l.length < MAX ? [...l, { id: next.current++, canvas: c, url: c.toDataURL('image/jpeg', 0.7) }] : l))
  const files = async (fs: File[]) => { setE(fs.length + leaves.length > MAX ? `A field check takes up to ${MAX} leaves. The extra photos were left out.` : ''); for (const f of fs.slice(0, MAX - leaves.length)) try { add(await openPhoto(f)) } catch (x) { setE(message(x)) } }
  const run = async () => {
    const todo = leaves.filter((l) => !l.r)
    for (const [i, l] of todo.entries()) {
      setBusy(i + 1)
      let got: Partial<Leaf>
      try { got = { r: await analyze(l.canvas, { crop, region, source: 'upload' }), error: undefined } } catch (x) { got = { error: message(x) } }
      setLeaves((all) => all.map((a) => (a.id === l.id ? { ...a, ...got } : a)))
    }
    setBusy(0)
  }
  const sum = useMemo(() => {
    const ok = leaves.flatMap((l) => (l.r && !l.r.uncertain ? [l.r] : [])), sick = ok.filter((r) => !r.healthy), by = new Map<string, Result[]>()
    for (const r of sick) by.set(r.disease_name, [...(by.get(r.disease_name) ?? []), r])
    return { ok, sick, unsure: leaves.filter((l) => l.r?.uncertain).length, top: [...by].sort((a, b) => b[1].length - a[1].length) }
  }, [leaves])
  const waiting = leaves.filter((l) => !l.r).length
  if (open?.r) return <div className="wrap py-8"><button className="btn btn-line mb-8" onClick={() => setOpen(null)}>Back to field check</button><ResultView r={open.r} /></div>
  return (
    <Page title="Field check" lead={`Photograph 5 to ${MAX} leaves while walking across the field. You get one summary for the whole field.`}>
      {cam && <Camera live={false} crop={crop} onClose={() => setCam(false)} onShot={(c) => { add(c); if (leaves.length + 1 >= MAX) setCam(false) }} />}
      <input ref={file} type="file" accept="image/*" multiple hidden data-testid="files" onChange={(x) => { void files([...(x.target.files ?? [])]); x.target.value = '' }} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <button className="btn btn-dark" disabled={!!busy || leaves.length >= MAX} onClick={() => setCam(true)}><Cam aria-hidden />{t('take')}</button><button className="btn btn-line" disabled={!!busy || leaves.length >= MAX} onClick={() => file.current?.click()}><ImagePlus aria-hidden />{t('choose')}</button>
        <select aria-label={t('crop')} className="input" value={crop} onChange={(x) => setCrop(x.target.value)}><option value="">{t('anyCrop')}</option>{crops.map((c) => <option key={c}>{c}</option>)}</select><select aria-label={t('region')} className="input" value={region} onChange={(x) => setRegion(x.target.value)}>{regions.map((c) => <option key={c}>{c}</option>)}</select>
      </div>
      <div className="mt-4">{e && <Problem>{e}</Problem>}</div>
      {sum.ok.length > 0 && !busy && <section className="mt-8 rounded-lg bg-field p-6 text-white" aria-label="Field summary">
        <h2 className="text-2xl">{sum.sick.length === 0 ? 'No disease found in the leaves you checked' : `${sum.sick.length} of ${sum.ok.length} leaves look diseased`}</h2>
        <dl className="mt-4 grid grid-cols-2 gap-5 sm:grid-cols-4 [&_dt]:text-white/75"><Stat label="Leaves affected" value={pct(sum.sick.length / sum.ok.length)} /><Stat label="Diseased" value={sum.sick.length} /><Stat label="Healthy" value={sum.ok.length - sum.sick.length} /><Stat label="Not sure" value={sum.unsure} /></dl>
        {sum.top.map(([n, rs]) => <div key={n} className="mt-5 border-t border-white/25 pt-4"><h3 className="text-lg text-sun">{n}, {rs.length} {rs.length === 1 ? 'leaf' : 'leaves'}</h3><p className="mt-1">{rs[0].recommendation}</p></div>)}
        <p className="mt-5 text-sm text-white/75">This describes only the leaves you photographed. Check more plants before treating the whole field.</p></section>}
      {leaves.length > 0 && <>
        <ul className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">{leaves.map((l, i) => <li key={l.id}><img src={l.url} alt={`Leaf ${i + 1}`} className="aspect-square w-full rounded-lg object-cover" />
          <div className="mt-2">{l.r ? <button className="text-left" onClick={() => setOpen(l)}><span className="block font-semibold underline">{l.r.uncertain ? 'Not sure' : l.r.disease_name}</span><span className="mt-1 flex items-center gap-2 text-sm">{!l.r.uncertain && <Level value={l.r.severity} />}{pct(l.r.confidence)}</span></button> : <div className="flex items-start justify-between gap-2 text-sm"><span className={l.error ? 'text-rust' : 'text-soft'}>{l.error ?? `Leaf ${i + 1}`}</span>{!busy && <button className="min-h-11 px-1 font-semibold underline" onClick={() => setLeaves(leaves.filter((x) => x.id !== l.id))}>Remove</button>}</div>}</div></li>)}</ul>
        <div className="mt-8 flex flex-wrap gap-3">{waiting > 0 && <button className="btn btn-main min-h-14 px-7 text-lg" disabled={!!busy} onClick={run}>{busy ? `Checking leaf ${busy}…` : `Check ${waiting} ${waiting === 1 ? 'leaf' : 'leaves'}`}</button>}<button className="btn btn-line min-h-14" disabled={!!busy} onClick={() => { setLeaves([]); setE('') }}>Start again</button></div></>}
    </Page>
  )
}
