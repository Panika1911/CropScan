import { BellPlus, Download, Volume2, VolumeX } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { download } from '../lib/api'
import { canSay, hush, remindIn7Days, say } from '../lib/device'
import { useAuth } from '../lib/auth'
import { useT } from '../lib/i18n'
import type { Result } from '../lib/types'
import Reveal from './Reveal'
import { Level, message, pct, Problem } from './ui'

const List = ({ title, items }: { title: string; items: string[] }) => items.length ? <section className="panel"><h3 className="text-lg">{title}</h3><ul className="mt-2 list-disc space-y-1 pl-5 marker:text-leaf">{items.map((i) => <li key={i}>{i}</li>)}</ul></section> : null

export default function ResultView({ r }: { r: Result }) {
  const t = useT(), { user } = useAuth()
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [talking, setTalking] = useState(false), [note, setNote] = useState('')
  useEffect(() => () => void hush(), [r])
  const talk = async () => {
    if (talking) { setTalking(false); return hush() }
    setTalking(true)
    await say([r.uncertain ? 'The model is not sure.' : '', r.disease_name + '.', `Confidence ${pct(r.confidence)}.`, r.recommendation, r.organic_treatment.length ? `Organic options: ${r.organic_treatment.join(', ')}.` : '', `Prevention: ${r.prevention.join('. ')}.`].join(' '))
    setTalking(false)
  }
  const remind = async () => { setError(''); try { setNote(await remindIn7Days(r.disease_name)) } catch (e) { setError(message(e)) } }
  const pdf = async () => { setBusy(true); setError(''); try { await download('/api/report', `cropscan-${r.crop.toLowerCase().replace(/\W+/g, '-')}.pdf`, r) } catch (e) { setError(message(e)) } finally { setBusy(false) } }
  return (
    <article aria-label="Scan result" className="space-y-8">
      <header>
        {r.uncertain && <p className="mb-1 font-semibold text-amber">Best guess, low confidence</p>}
        <h2 className="text-3xl sm:text-4xl">{r.disease_name}</h2>
        <p className="mt-1 text-soft">{r.cause}</p>
        <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-3">
          <div><dt className="text-sm text-soft">{t('confidence')}</dt><dd className="font-display text-2xl font-bold tabular-nums">{pct(r.confidence, 1)}</dd></div>
          <div><dt className="text-sm text-soft">{t('severity')}</dt><dd className="mt-1">{r.uncertain && !r.healthy ? <span className="font-semibold">Not graded</span> : <Level value={r.severity} />}</dd></div>
          {!r.healthy && r.quality.damage_fraction != null && <div><dt className="text-sm text-soft">Discoloured leaf area</dt><dd className="font-display text-2xl font-bold tabular-nums">{pct(r.quality.damage_fraction)}</dd></div>}
        </dl>
        {!r.healthy && !r.uncertain && <p className="mt-2 max-w-prose text-sm text-soft">Severity follows the model's confidence. The discoloured area is measured from the photo's colours, so read the two together.</p>}
      </header>
      {(r.warnings.length > 0 || r.quality.tips.length > 0) && <div className="rounded-lg border border-sun bg-[#fff6df] p-3">{[...r.warnings, ...r.quality.tips].map((w) => <p key={w}>{w}</p>)}</div>}
      {r.offline && <p className="rounded-lg border border-line bg-white p-3">The server could not be reached, so this result was made on your device. It is not saved in your history.</p>}
      {r.image && r.heatmap && <figure><Reveal photo={r.image} heat={r.heatmap} alt="Your leaf photo" className="aspect-square max-w-md rounded-lg" /><figcaption className="mt-2 max-w-md text-sm text-soft">Drag to compare. Bright areas on the heat map influenced the result most.</figcaption></figure>}
      <section className="rounded-lg bg-field p-5 text-white"><h3 className="text-lg text-sun">{t('todo')}</h3><p className="mt-1 text-lg">{r.recommendation}</p></section>
      <div className="flex flex-wrap gap-3">
        <button className="btn btn-main" disabled={busy} onClick={pdf}><Download className="size-5" aria-hidden />{busy ? 'Preparing PDF…' : t('pdf')}</button>
        {canSay && <button className="btn btn-line" onClick={talk}>{talking ? <VolumeX className="size-5" aria-hidden /> : <Volume2 className="size-5" aria-hidden />}{talking ? 'Stop' : t('listen')}</button>}
        {!r.healthy && <button className="btn btn-line" onClick={remind}><BellPlus className="size-5" aria-hidden />Remind me in 7 days</button>}
      </div>
      {note && <p role="status" className="font-semibold text-leaf">{note}</p>}
      {error && <Problem>{error}</Problem>}
      <div className="grid gap-x-10 gap-y-7 sm:grid-cols-2">
        <section className="panel"><h3 className="text-lg">{t('symptoms')}</h3><p className="mt-2">{r.symptoms}</p></section>
        <List title={t('prevention')} items={r.prevention} />
        <List title={t('organic')} items={r.organic_treatment} />
        <List title={t('chemical')} items={r.chemical_treatment} />
        <section className="panel"><h3 className="text-lg">{t('soil')}</h3><p className="mt-2"><strong>{r.soil.region}: {r.soil.soil}.</strong> {r.soil.advice}</p></section>
        <section className="panel"><h3 className="text-lg">{t('matches')}</h3>
          <ol className="mt-2 space-y-2">{r.top5.map((m) => <li key={m.class}><div className="flex justify-between gap-3 text-[.95rem]"><span>{m.crop}: {m.disease}</span><span className="tabular-nums">{pct(m.confidence, 1)}</span></div><div className="mt-1 h-1.5 bg-line"><div className="h-full bg-leaf" style={{ width: pct(m.confidence, 1) }} /></div></li>)}</ol>
        </section>
      </div>
      {r.chemical_treatment.length > 0 && <p className="text-sm text-soft">Use only products registered for this crop in your state. Follow the label for dose, waiting period and protective gear, and confirm the disease with an agriculture officer first.</p>}
      <p className="text-sm text-soft">Photo {r.resolution} px. Analyzed in {Math.round(r.metrics.latency_ms)} ms{r.metrics.memory_mb ? `, server memory ${Math.round(r.metrics.memory_mb)} MB` : ', on this device'}. {r.saved ? 'Saved in your history.' : !user && <Link className="font-semibold text-field underline" to="/login">Log in to keep a history of scans.</Link>}</p>
    </article>
  )
}
