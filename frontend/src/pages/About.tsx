import { useEffect, useState } from 'react'
import { Loading, Page, pct } from '../components/ui'
import { evaluation } from '../lib/api'
import type { Evaluation } from '../lib/types'

const STEPS = [['Check the photo', 'The server accepts JPG and PNG up to 8 MB, turns the photo upright, and uses OpenCV to confirm there is a leaf.'], ['Prepare it', 'The photo is resized to 224 × 224 pixels and its values are scaled to between 0 and 1.'], ['Predict', 'The CNN gives a probability for each of the 38 classes. If you chose a crop, only that crop is considered.'], ['Explain', 'A Grad-CAM style heat map shows which parts of the leaf pushed the model to its answer.'], ['Advise', 'The result is matched with treatment, prevention and soil advice for your region.']]
export default function About() {
  const [ev, setEv] = useState<Evaluation | null>(null)
  useEffect(() => { evaluation().then(setEv).catch(() => {}) }, [])
  if (!ev) return <Loading />
  const rows = [['Clean photos (PlantVillage)', ev.test], ['The same leaves on simulated field backgrounds', ev.fieldtest], ['Real field photos (PlantDoc)', ev.doctest]] as const
  return (
    <Page title="The model" lead="A convolutional neural network (MobileNetV2) trained with TensorFlow and Keras to recognise 38 classes.">
      <h2 className="text-2xl">What happens to your photo</h2>
      <ol className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-5">{STEPS.map(([h, p], i) => <li key={h} className="panel"><p className="font-display text-2xl font-bold text-leaf">{i + 1}</p><h3 className="text-lg">{h}</h3><p className="mt-1 text-soft">{p}</p></li>)}</ol>
      <h2 className="mt-14 text-2xl">Accuracy on photos it never saw</h2>
      <div className="mt-4 overflow-x-auto"><table className="w-full min-w-lg text-left tabular-nums"><thead><tr className="border-b-2 border-field"><th className="py-2">Test set</th><th>Photos</th><th>Accuracy</th><th>In top 3</th><th>Macro F1</th></tr></thead><tbody>{rows.map(([n, s]) => <tr key={n} className="border-b border-line"><th className="py-3 pr-4 font-medium">{n}</th><td>{s.images.toLocaleString('en-IN')}</td><td className="font-semibold">{pct(s.accuracy, 1)}</td><td>{pct(s.top3, 1)}</td><td>{s.macro_f1.toFixed(3)}</td></tr>)}</tbody></table></div>
      <p className="mt-4 max-w-prose">PlantVillage has several photos of the same leaf. We kept all photos of one leaf on the same side of the split, so the model is never tested on a leaf it trained on.</p>
      <h2 className="mt-14 text-2xl">What it cannot do</h2>
      <ul className="mt-3 max-w-prose list-disc space-y-1 pl-5"><li>It knows only the 38 classes listed below. Another disease will be given the closest known name.</li><li>It looks at one leaf at a time, not a whole field.</li><li>Busy backgrounds, shade and blur lower its accuracy. Fill the frame with one leaf.</li><li>Severity follows the model's confidence, so it is not a lab measurement of damage.</li></ul>
      <h2 className="mt-14 text-2xl">Results for each class</h2>
      <div className="mt-4 max-h-[32rem] overflow-auto border-y border-line"><table className="w-full min-w-lg text-left text-[.95rem] tabular-nums"><thead className="sticky top-0 bg-paper"><tr><th className="py-2">Class</th><th>Test photos</th><th>Precision</th><th>Recall</th><th>F1</th></tr></thead><tbody>{ev.per_class.map((c) => <tr key={c.class} className="border-t border-line"><td className="py-2 pr-4">{c.class.replace('___', ': ').replace(/_/g, ' ')}</td><td>{c.images}</td><td>{c.precision.toFixed(3)}</td><td>{c.recall.toFixed(3)}</td><td>{c.f1.toFixed(3)}</td></tr>)}</tbody></table></div>
    </Page>
  )
}
