import { useState } from 'react'
/** Drag to compare the leaf photo with the model's heat map. */
export default function Reveal({ photo, heat, alt, start = 50, className = '' }: { photo: string; heat: string; alt: string; start?: number; className?: string }) {
  const [x, setX] = useState(start)
  return (
    <div className={`relative overflow-hidden bg-field ${className}`}>
      <img src={photo} alt={alt} className="block size-full object-cover" />
      <img src={heat} alt="" className="absolute inset-0 size-full object-cover" style={{ clipPath: `inset(0 0 0 ${x}%)` }} />
      <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-white" style={{ left: `${x}%` }}><span className="absolute top-1/2 left-1/2 grid size-11 -translate-1/2 place-items-center rounded-full border-2 border-white bg-field text-lg text-white" aria-hidden>⇔</span></div>
      <input type="range" min={0} max={100} value={x} onChange={(e) => setX(+e.target.value)} aria-label="Compare photo and heat map" className="absolute inset-0 size-full cursor-ew-resize touch-pan-y opacity-0" />
    </div>
  )
}
