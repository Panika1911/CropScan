import { LocateFixed, Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { message, Page, Problem } from '../components/ui'
import { Ranked } from '../components/charts'
import { get, soils } from '../lib/api'
import { useAuth } from '../lib/auth'
import type { Count } from '../lib/types'
import { daily, type Day } from '../lib/risk'

type Place = { name: string; lat: number; lon: number }
type Forecast = { hourly: { time: string[]; temperature_2m: number[]; relative_humidity_2m: number[]; precipitation: number[] } }
const json = async <T,>(u: string) => { const r = await fetch(u, { signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error(); return r.json() as Promise<T> }
const TONE = { Low: 'bg-sprout text-field', Medium: 'bg-[#fbe3b0] text-[#6b3f00]', High: 'bg-rust text-white' }

export default function Weather() {
  const [q, setQ] = useState(''), [place, setPlace] = useState(''), [days, setDays] = useState<Day[]>([]), [busy, setBusy] = useState(false), [e, setE] = useState('')
  const load = async (p: Place) => {
    const f = await json<Forecast>(`https://api.open-meteo.com/v1/forecast?latitude=${p.lat.toFixed(2)}&longitude=${p.lon.toFixed(2)}&hourly=temperature_2m,relative_humidity_2m,precipitation&timezone=auto&past_days=1&forecast_days=7`)
    const h = f.hourly
    setDays(daily(h.time.map((time, i) => ({ time, temp: h.temperature_2m[i], rh: h.relative_humidity_2m[i], rain: h.precipitation[i] }))).slice(1)); setPlace(p.name)
  }
  const go = async (job: () => Promise<void>) => { setBusy(true); setE(''); try { await job() } catch (x) { setE(x instanceof Error && x.message ? x.message : 'The forecast could not be loaded. Check your internet and try again.') } finally { setBusy(false) } }
  const search = () => go(async () => {
    const r = await json<{ results?: { name: string; admin1?: string; latitude: number; longitude: number }[] }>(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q.trim())}&count=1`)
    const p = r.results?.[0]; if (!p) throw new Error('This place was not found. Try the nearest town.')
    await load({ name: [p.name, p.admin1].filter(Boolean).join(', '), lat: p.latitude, lon: p.longitude })
  })
  const here = () => go(async () => {
    const c = await new Promise<GeolocationPosition>((ok, no) => navigator.geolocation.getCurrentPosition(ok, () => no(new Error('Your location is not available. Type your town instead.')), { timeout: 15000 }))
    await load({ name: 'Your location', lat: c.coords.latitude, lon: c.coords.longitude })
  })
  const alert = days.filter((d) => d.hutton)
  return (
    <Page title="Alerts" lead="See which days favour leaf disease, and what other farmers have found in your state.">
      <h2 className="mb-1 text-2xl">Weather risk</h2><p className="mb-4 max-w-prose text-soft">Most leaf diseases need damp leaves. This uses the hourly forecast for your place.</p>
      <form className="flex max-w-2xl flex-wrap gap-3" onSubmit={(x) => { x.preventDefault(); if (q.trim()) void search() }}>
        <input className="input min-w-52 flex-1" aria-label="Town or village" placeholder="Town, for example Ramanagara" value={q} onChange={(x) => setQ(x.target.value)} /><button className="btn btn-dark" disabled={busy || !q.trim()}><Search className="size-5" aria-hidden />{busy ? 'Checking…' : 'Check'}</button>
        <button type="button" className="btn btn-line" disabled={busy} onClick={here}><LocateFixed className="size-5" aria-hidden />Use my location</button>
      </form>
      <div className="mt-6" aria-live="polite">{e && <Problem>{e}</Problem>}
        {days.length > 0 && <>
          <h3 className="mt-4 text-xl">{place}</h3>
          <p className={`mt-3 rounded-lg p-4 text-lg ${alert.length ? 'bg-rust text-white' : 'bg-sprout'}`}>{alert.length ? `Late blight alert for potato and tomato on ${alert.map((d) => new Date(d.date).toLocaleDateString('en-IN', { weekday: 'long' })).join(', ')}. Check the field daily and protect healthy plants before then.` : 'No late blight alert for the next 7 days.'}</p>
          <div className="mt-6 overflow-x-auto"><table className="w-full min-w-xl text-left tabular-nums"><thead><tr className="border-b-2 border-field">{['Day', 'Temperature', 'Humid hours', 'Rain', 'General fungal risk', 'Late blight weather'].map((h) => <th key={h} className="py-2 pr-4 font-semibold">{h}</th>)}</tr></thead>
            <tbody>{days.map((d) => <tr key={d.date} className="border-b border-line"><td className="py-3 pr-4 font-medium">{new Date(d.date).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}</td><td className="pr-4">{Math.round(d.min)} to {Math.round(d.max)} °C</td><td className="pr-4">{d.humid}</td><td className="pr-4">{d.rain.toFixed(1)} mm</td><td className="pr-4"><span className={`rounded px-2 py-0.5 text-sm font-semibold ${TONE[d.fungal]}`}>{d.fungal}</span></td><td>{d.hutton ? 'Alert' : d.blight ? 'Favourable day' : 'No'}</td></tr>)}</tbody></table></div>
        </>}</div>
      <p className="mt-8 max-w-prose text-sm text-soft">The late blight alert uses the Hutton criteria: two days in a row that each stay at 10 °C or above and have at least 6 hours at 90% humidity. General fungal risk is a simple estimate from warm, humid hours. Weather data by <a className="underline" href="https://open-meteo.com/">Open-Meteo.com</a> (CC BY 4.0).</p>
      <Reported />
    </Page>
  )
}

function Reported() {
  const { user } = useAuth(), [region, setRegion] = useState(user?.region ?? 'Karnataka'), [all, setAll] = useState<string[]>([region]), [d, setD] = useState<{ total: number; diseases: Count[] } | null>(null), [e, setE] = useState('')
  useEffect(() => { soils().then((s) => setAll(s.map((x) => x.region))).catch(() => {}) }, [])
  useEffect(() => { let live = true; get<{ total: number; diseases: Count[] }>(`/api/outbreaks?region=${encodeURIComponent(region)}`).then((x) => { if (live) { setD(x); setE('') } }, (x) => { if (live) setE(message(x)) }); return () => { live = false } }, [region])
  return (
    <section className="mt-14 max-w-2xl"><h2 className="text-2xl">Found in your state</h2><p className="mt-1 text-soft">Diseases found by CropScan users in the last 30 days. Only confident results count, without names or photos.</p>
      <select aria-label="State" className="input mt-4 max-w-xs" value={region} onChange={(x) => setRegion(x.target.value)}>{all.map((r) => <option key={r}>{r}</option>)}</select>
      <div className="mt-6">{e ? <Problem>{e}</Problem> : d && (d.diseases.length ? <Ranked title={`${region}, last 30 days`} data={d.diseases} /> : <p className="panel">Not enough scans from {region} yet. A disease is listed once it has been found at least 3 times.</p>)}</div>
    </section>
  )
}
