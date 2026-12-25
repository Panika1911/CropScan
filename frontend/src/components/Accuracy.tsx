import { Link } from 'react-router-dom'
import type { Evaluation } from '../lib/types'
import { pct } from './ui'

/** One square per real field photo in the test set. */
export default function Accuracy({ ev }: { ev: Evaluation }) {
  const n = ev.doctest.images, right = Math.round(ev.doctest.accuracy * n), near = Math.round(ev.doctest.top3 * n) - right
  const key = [['bg-field', `${right} named correctly`], ['bg-sun', `${near} had the right answer in the top 3`], ['border-2 border-rust', `${n - right - near} missed`]]
  return (
    <section className="wrap grid gap-12 py-20 lg:grid-cols-[1fr_1.15fr]">
      <div><h2 className="text-3xl sm:text-5xl">How often is it right?</h2>
        <p className="mt-5 max-w-prose text-lg">On clean photos of a single leaf it names the right class <strong>{pct(ev.test.accuracy, 1)}</strong> of the time, across {ev.test.images.toLocaleString('en-IN')} photos it had never seen.</p>
        <p className="mt-3 max-w-prose text-lg">Real fields are harder. Shade, busy backgrounds and overlapping leaves bring that down to <strong>{pct(ev.doctest.accuracy, 1)}</strong>. Fill the frame with one leaf in daylight for the best result.</p>
        <Link className="mt-6 inline-block font-semibold underline" to="/model">See results for every class</Link></div>
      <figure><div role="img" aria-label={key.map((k) => k[1]).join(', ')} className="grid grid-cols-[repeat(20,1fr)] gap-1 sm:gap-1.5">{Array.from({ length: n }, (_, i) => <span key={i} className={`aspect-square rounded-[3px] ${i < right ? key[0][0] : i < right + near ? key[1][0] : key[2][0]}`} />)}</div>
        <figcaption className="mt-5"><p className="font-semibold">Each square is one of {n} real field photos (PlantDoc test set)</p><ul className="mt-2 flex flex-wrap gap-x-6 gap-y-1">{key.map(([c, t]) => <li key={t} className="flex items-center gap-2"><span className={`size-3.5 rounded-[3px] ${c}`} aria-hidden />{t}</li>)}</ul></figcaption></figure>
    </section>
  )
}
