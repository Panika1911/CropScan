import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Daily, Performance, Ranked, Stat } from '../components/charts'
import { Loading, message, Page, pct, Problem } from '../components/ui'
import { get } from '../lib/api'
import { useAuth } from '../lib/auth'
import type { Analytics } from '../lib/types'

export default function Dashboard() {
  const { user } = useAuth(), [d, setD] = useState<Analytics | null>(null), [e, setE] = useState('')
  useEffect(() => { get<Analytics>('/api/analytics').then(setD, (x) => setE(message(x))) }, [])
  if (!d && !e) return <Loading />
  return (
    <Page title={`${user!.name}'s field`} lead="Everything here comes from the leaves you have scanned." action={<Link to="/scan" className="btn btn-main">Scan a leaf</Link>}>
      {e && <Problem>{e}</Problem>}
      {d && (d.total === 0 ? <p className="panel">You have no scans yet. Scan your first leaf and your crop health will show up here.</p> : <>
        <dl className="grid grid-cols-2 gap-6 sm:grid-cols-4"><Stat label="Leaves scanned" value={d.total} /><Stat label="Diseased" value={d.diseased} /><Stat label="Healthy" value={d.healthy} /><Stat label="Average confidence" value={pct(d.avg_confidence)} /></dl>
        <div className="mt-10 grid gap-10 md:grid-cols-2"><Daily data={d.daily} />{d.diseases.length > 0 && <Ranked title="Diseases found most" data={d.diseases} />}<Ranked title="Severity" note="Healthy leaves count as None" data={d.severity} /><Ranked title="Crops scanned" data={d.crops} /></div>
        <Performance p={d.performance} /></>)}
    </Page>
  )
}
