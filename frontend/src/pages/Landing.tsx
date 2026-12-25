import { Camera, ImageUp, ScanLine } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Install from '../components/Install'
import Accuracy from '../components/Accuracy'
import Layers from '../components/Layers'
import LeafCloud from '../components/LeafCloud'
import TryLive from '../components/TryLive'
import { Credits } from '../components/Shell'
import { evaluation } from '../lib/api'
import { useT } from '../lib/i18n'
import type { Evaluation } from '../lib/types'

export default function Landing() {
  const t = useT(), [ev, setEv] = useState<Evaluation | null>(null)
  useEffect(() => { evaluation().then(setEv).catch(() => {}) }, [])
  return (
    <>
      <section className="overflow-hidden bg-field text-white">
        <div className="relative mx-auto grid max-w-[100rem] lg:min-h-[min(46rem,calc(100dvh-4rem))] lg:grid-cols-[1fr_1.1fr]">
          <div className="z-10 flex flex-col justify-center px-4 pt-12 sm:px-6 lg:py-16 lg:pl-[max(1.5rem,calc((min(100vw,100rem)-72rem)/2+1.5rem))]">
            <h1 className="text-[2.6rem] sm:text-6xl xl:text-7xl">{t('heroTitle')}</h1>
            <p className="mt-6 max-w-xl text-lg text-white/85 sm:text-xl">{t('heroText')}</p>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3"><Link to="/scan" className="btn btn-main min-h-14 px-7 text-lg"><ScanLine aria-hidden />{t('start')}</Link><span className="text-white/75">Free, no account needed</span></div>
          </div>
          <figure className="relative h-[27rem] sm:h-[34rem] lg:h-auto"><LeafCloud className="absolute inset-0" />
            <figcaption className="pointer-events-none absolute inset-x-4 bottom-4 text-center text-white/80">Move over the leaf to see what the AI looks at</figcaption></figure>
        </div>
      </section>
      <section className="bg-[#082a21] text-white"><div className="wrap py-20"><TryLive /></div></section>
      <Layers />
      <section className="wrap pb-20">
        <h2 className="text-3xl sm:text-5xl">Three ways to scan</h2>
        <div className="mt-8 grid gap-8 md:grid-cols-3">
          {[[Camera, 'Take a photo', 'Open the camera inside the site, fill the frame with one leaf, and check the shot before you send it.'], [ImageUp, 'Choose from your gallery', 'Use a photo you already have. It is shrunk on your phone first, so it uploads quickly on slow networks.'], [ScanLine, 'Scan live', 'Move the phone over the plant. The leaf is outlined and named as you point, even without internet after the first use.']].map(([Icon, h, p]) => { const I = Icon as typeof Camera; return <div key={h as string} className="panel"><I className="size-7 text-leaf" aria-hidden /><h3 className="mt-3 text-xl">{h as string}</h3><p className="mt-2 text-soft">{p as string}</p></div> })}
        </div>
      </section>
      <section className="bg-sprout">
        <div className="wrap grid gap-10 py-16 md:grid-cols-[1.1fr_1fr]">
          <div><h2 className="text-3xl sm:text-4xl">Advice you can act on, not just a name</h2><p className="mt-4 max-w-prose">Every result covers organic and chemical options, how to stop the disease coming back, and soil advice for your state. Save it as a PDF to show an agriculture officer, or have it read aloud.</p>
            <div className="mt-6 flex flex-wrap gap-3"><Link className="btn btn-dark" to="/diseases">Browse all diseases</Link><Link className="btn btn-line" to="/weather">See disease alerts</Link></div></div>
          <div className="self-center"><p className="font-display text-2xl leading-snug font-bold">Up to 40% of crop production is lost to plant pests and diseases every year.</p><p className="mt-2 text-soft">Food and Agriculture Organization of the United Nations. <a className="underline" href="https://www.fao.org/plant-production-protection/about/en">Read the source</a></p></div>
        </div>
      </section>
      <Install />
      {ev && <Accuracy ev={ev} />}
      <footer className="border-t border-line py-8 text-sm text-soft lg:hidden"><Credits /></footer>
    </>
  )
}
