import { useEffect, useRef, useState } from 'react'

const STEPS = [
  ['tomato', 'Your photo', 'The leaf is resized to 224 by 224 pixels. That is all the network ever sees.', '224 × 224 pixels'],
  ['layer-1', 'First it finds edges and light', 'The opening layer reacts to outlines, brightness and simple colour changes.', '112 × 112 grid, 32 filters'],
  ['layer-2', 'Then veins and texture', 'Small strokes join up. The vein pattern that helps tell crops apart starts to show.', '56 × 56 grid, 144 filters'],
  ['layer-3', 'Then patterns on the leaf', 'Detail is traded for meaning. Filters respond to whole patches, not single lines.', '28 × 28 grid, 192 filters'],
  ['layer-4', 'Then the regions that matter', 'Most of the leaf goes quiet. A few areas light up strongly.', '14 × 14 grid, 576 filters'],
  ['hero-heat', 'Finally, an answer', 'The last layer weighs 1,280 signals and settles on tomato early blight. Bright areas carried the most weight.', '7 × 7 grid, 1,280 filters'],
]
/** Real activations of the trained model for one leaf, one stage per scroll step. */
export default function Layers() {
  const [on, setOn] = useState(0), list = useRef<HTMLOListElement>(null)
  useEffect(() => {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) setOn(Number((e.target as HTMLElement).dataset.i)) }), { rootMargin: '-55% 0px -40% 0px' })
    list.current?.querySelectorAll('li').forEach((l) => io.observe(l))
    return () => io.disconnect()
  }, [])
  return (
    <section className="wrap py-20">
      <h2 className="max-w-3xl text-3xl sm:text-5xl">What the network sees in one leaf</h2>
      <p className="mt-4 max-w-prose text-lg text-soft">These are not illustrations. Each picture is recorded from the trained CropScan model as it reads this tomato leaf.</p>
      <div className="mt-8 grid lg:mt-4 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
        <div className="sticky top-16 z-10 -mx-4 self-start bg-paper px-4 py-3 sm:mx-0 sm:px-0 lg:top-24 lg:py-8">
          <div className="relative mx-auto aspect-square w-full max-w-[min(100%,38dvh)] overflow-hidden rounded-lg bg-field lg:max-w-[min(100%,74dvh)]">
            {STEPS.map(([src, alt], i) => <img key={src} src={`/samples/${src}.jpg`} alt={i === on ? alt : ''} loading="lazy" className="absolute inset-0 size-full object-cover transition-[opacity,transform] duration-700 ease-out" style={{ opacity: i <= on ? 1 : 0, transform: i <= on ? 'none' : 'scale(1.12)', imageRendering: i > 0 && i < 5 ? 'pixelated' : 'auto' }} />)}
          </div>
          <div className="mx-auto mt-3 flex max-w-[min(100%,38dvh)] gap-1.5 lg:max-w-[min(100%,74dvh)]" aria-hidden>{STEPS.map((s, i) => <span key={s[0]} className={`h-1.5 flex-1 rounded-full transition-colors duration-500 ${i <= on ? 'bg-leaf' : 'bg-line'}`} />)}</div>
        </div>
        <ol ref={list} className="pb-[12vh] lg:pt-[14vh]">{STEPS.map(([k, h, p, n], i) => <li key={k} data-i={i} className={`flex min-h-[44vh] flex-col justify-center transition-opacity duration-500 lg:min-h-[58vh] ${i === on ? '' : 'opacity-40'}`}><h3 className="text-2xl sm:text-3xl">{h}</h3><p className="mt-3 max-w-md text-lg">{p}</p><p className="mt-3 font-semibold text-leaf tabular-nums">{n}</p></li>)}</ol>
      </div>
    </section>
  )
}
