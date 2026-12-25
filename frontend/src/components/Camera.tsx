import { Camera as Cam, Flashlight, FlashlightOff, SwitchCamera, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useT } from '../lib/i18n'
import { findLeaf, infer, loadModel, pixels, SIZE, toCanvas, type Box } from '../lib/leaf'
import type { Disease } from '../lib/types'
import { pct, Problem } from './ui'

type Reading = { d: Disease; conf: number; ms: number }
const why = (e: unknown) => {
  const n = (e as DOMException)?.name
  return n === 'NotAllowedError' ? 'Camera access is blocked. Allow the camera for this site in your browser settings, then try again.'
    : n === 'NotFoundError' || n === 'OverconstrainedError' ? 'No camera was found on this device. Choose a photo instead.'
      : n === 'NotReadableError' ? 'Another app is using the camera. Close it and try again.'
        : 'The camera could not start. Choose a photo instead.'
}

export default function Camera({ live, crop, onShot, onClose }: { live: boolean; crop: string; onShot: (c: HTMLCanvasElement) => void; onClose: () => void }) {
  const t = useT(), video = useRef<HTMLVideoElement>(null), box = useRef<HTMLDialogElement>(null)
  const [facing, setFacing] = useState<'environment' | 'user'>('environment')
  const [error, setError] = useState(''), [on, setOn] = useState(false)
  const [model, setModel] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [torch, setTorch] = useState<boolean | null>(null)
  const [leaf, setLeaf] = useState<Box | null>(null), [read, setRead] = useState<Reading | null>(null)

  useEffect(() => { const d = box.current; d?.showModal(); return () => d?.close() }, [])
  useEffect(() => {
    let stream: MediaStream | null = null, gone = false
    setOn(false); setError('')
    if (!navigator.mediaDevices?.getUserMedia) { setError('The camera needs a secure (https) address. Choose a photo instead.'); return }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 1280 } }, audio: false }).then(async (s) => {
      stream = s
      if (gone) return s.getTracks().forEach((x) => x.stop())
      const v = video.current!; v.srcObject = s; await v.play(); setOn(true)
      const caps = s.getVideoTracks()[0].getCapabilities?.() as { torch?: boolean } | undefined
      setTorch(caps?.torch ? false : null)
    }).catch((e) => { if (!gone) setError(why(e)) })
    return () => { gone = true; stream?.getTracks().forEach((x) => x.stop()) }
  }, [facing])

  useEffect(() => { if (live) loadModel().then(() => setModel('ready'), () => setModel('failed')) }, [live])

  /** The square the user sees, so the analysis matches the frame on screen. */
  const square = useCallback(() => {
    const v = video.current!, s = Math.min(v.videoWidth, v.videoHeight), c = document.createElement('canvas')
    c.width = c.height = s
    c.getContext('2d')!.drawImage(v, (v.videoWidth - s) / 2, (v.videoHeight - s) / 2, s, s, 0, 0, s, s)
    return c
  }, [])

  useEffect(() => {
    if (!live || !on || model !== 'ready') return
    let stop = false, avg: number[] | null = null, timer = 0
    const tick = async () => {
      if (stop) return
      const t0 = performance.now()
      if (!document.hidden && video.current?.videoWidth) {
        const px = pixels(square()), found = findLeaf(px, SIZE)
        setLeaf(found)
        if (!found) { avg = null; setRead(null) }
        else try {
          const { probs, list } = await infer(px)
          if (stop) return
          let p = Array.from(probs)
          if (crop) { const m = p.reduce((a, v, i) => a + (list[i].crop === crop ? v : 0), 0); if (m >= 0.3) p = p.map((v, i) => (list[i].crop === crop ? v / m : 0)) }
          const last: number[] | null = avg
          avg = last ? p.map((v, i) => 0.5 * v + 0.5 * last[i]) : p
          const i = avg.indexOf(Math.max(...avg))
          setRead({ d: list[i], conf: avg[i], ms: Math.round(performance.now() - t0) })
        } catch { setModel('failed'); return }
      }
      timer = window.setTimeout(tick, Math.max(250, 700 - (performance.now() - t0)))
    }
    void tick()
    return () => { stop = true; clearTimeout(timer) }
  }, [live, on, model, crop, square])

  const sure = read && read.conf >= 0.5
  return (
    <dialog ref={box} onCancel={onClose} aria-label={live ? t('live') : t('take')} className="m-0 h-dvh max-h-none w-screen max-w-none bg-[#061f18] p-0 text-white">
      <div className="safe-top safe-bottom mx-auto flex h-full max-w-xl flex-col">
        <div className="flex items-center justify-between p-3">
          <h2 className="text-lg">{live ? t('live') : t('take')}</h2>
          <button className="inline-flex min-h-11 items-center gap-2 px-2" onClick={onClose}><X aria-hidden /> Close</button>
        </div>
        <div className="relative mx-auto aspect-square w-full max-w-[min(100%,62dvh)] overflow-hidden bg-black">
          <video ref={video} playsInline muted className="size-full object-cover" />
          {on && live && leaf && (
            <div className="absolute rounded-md border-3 border-sun transition-all duration-300" style={{ left: pct(leaf.x), top: pct(leaf.y), width: pct(leaf.w), height: pct(leaf.h) }}><span className="absolute -top-px -left-px rounded-br bg-sun px-1.5 text-sm font-semibold text-field">Leaf</span></div>
          )}
          {on && !live && <div className="pointer-events-none absolute inset-[9%] rounded-xl border-2 border-dashed border-white/70" />}
          {!on && !error && <p className="absolute inset-0 grid place-items-center">Starting camera…</p>}
        </div>
        <div className="flex flex-1 flex-col justify-between gap-4 p-4">
          <div aria-live="polite" className="min-h-20">
            {error ? <Problem>{error}</Problem>
              : !live ? <p className="text-white/85">Fill the dashed frame with one leaf.</p>
                : model === 'loading' ? <p>Loading the scanner. The first time is a download of about 25 MB, then it works offline.</p>
                  : model === 'failed' ? <p>Live results are not available on this phone. You can still take the photo.</p>
                    : !leaf ? <p>Looking for a leaf. Move closer until it fills most of the frame.</p>
                      : read && <><p className="font-display text-2xl font-bold">{sure ? `${read.d.crop}: ${read.d.disease}` : 'Hold steady, not sure yet'}</p><p className="text-white/85">{sure ? `${t('confidence')} ${pct(read.conf)}, read in ${read.ms} ms on this device` : 'Try another angle or better light.'}</p></>}
          </div>
          <div className="flex items-center justify-center gap-3 pb-3">
            <button className="btn btn-main min-h-14 flex-1 text-lg" disabled={!on} onClick={() => onShot(toCanvas(square()))}><Cam aria-hidden />{live ? 'Get full result' : t('take')}</button>
            {torch !== null && <button className="btn min-h-14 border border-white/40" aria-pressed={torch} aria-label="Torch" onClick={() => { const tr = (video.current?.srcObject as MediaStream | null)?.getVideoTracks()[0]; tr?.applyConstraints({ advanced: [{ torch: !torch } as MediaTrackConstraintSet] }).then(() => setTorch(!torch), () => setTorch(null)) }}>{torch ? <Flashlight className="text-sun" aria-hidden /> : <FlashlightOff aria-hidden />}</button>}
            <button className="btn min-h-14 border border-white/40" onClick={() => setFacing(facing === 'user' ? 'environment' : 'user')} aria-label="Switch camera"><SwitchCamera aria-hidden /></button>
          </div>
        </div>
      </div>
    </dialog>
  )
}
