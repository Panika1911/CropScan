import { useEffect, useState } from 'react'
import { Loading, Page, Problem } from '../components/ui'
import { diseases } from '../lib/api'
import { useT } from '../lib/i18n'
import type { Disease } from '../lib/types'

export default function Library() {
  const t = useT(), [all, setAll] = useState<Disease[] | null>(null), [e, setE] = useState(false), [crop, setCrop] = useState(''), [q, setQ] = useState('')
  useEffect(() => { diseases().then(setAll, () => setE(true)) }, [])
  if (e) return <Page title="Diseases"><Problem>The disease list could not be loaded. Check your internet and reload the page.</Problem></Page>
  if (!all) return <Loading />
  const sick = all.filter((d) => d.disease !== 'Healthy')
  const show = sick.filter((d) => (!crop || d.crop === crop) && `${d.crop} ${d.disease} ${d.symptoms} ${d.cause}`.toLowerCase().includes(q.trim().toLowerCase()))
  return (
    <Page title="Diseases CropScan can recognise" lead={`${sick.length} diseases and pests, plus healthy leaves, across ${new Set(all.map((d) => d.crop)).size} crops. Anything outside this list cannot be detected.`}>
      <div className="mb-8 grid gap-3 sm:grid-cols-[1fr_14rem]"><input type="search" className="input" placeholder="Search by name or symptom" aria-label="Search diseases" value={q} onChange={(x) => setQ(x.target.value)} /><select className="input" aria-label="Crop" value={crop} onChange={(x) => setCrop(x.target.value)}><option value="">All crops</option>{[...new Set(sick.map((d) => d.crop))].map((c) => <option key={c}>{c}</option>)}</select></div>
      {show.length === 0 && <p>No disease matches. Try a simpler word such as "spots" or "yellow".</p>}
      <div className="border-b border-line">{show.map((d) => (
        <details key={d.class} className="group border-t border-line">
          <summary className="flex items-baseline justify-between gap-4 py-4 marker:content-none"><span><span className="font-display text-xl font-bold">{d.disease}</span><span className="ml-3 text-soft">{d.crop}</span></span><span className="text-sm text-soft">{d.type}</span></summary>
          <div className="grid gap-x-10 gap-y-5 pb-8 sm:grid-cols-2">
            <div><h3>{t('symptoms')}</h3><p className="mt-1">{d.symptoms}</p><p className="mt-2 text-soft">{t('cause')}: {d.cause}</p></div><div><h3>{t('todo')}</h3><p className="mt-1">{d.recommendation}</p></div>
            {([['organic', d.organic], ['chemical', d.chemical], ['prevention', d.prevention]] as const).map(([k, v]) => <div key={k}><h3>{t(k)}</h3><ul className="mt-1 list-disc pl-5">{v.map((i) => <li key={i}>{i}</li>)}</ul></div>)}
          </div>
        </details>))}</div>
      <p className="mt-6 text-sm text-soft">Use only products registered for the crop in your state, and follow the label for dose and waiting period.</p>
    </Page>
  )
}
