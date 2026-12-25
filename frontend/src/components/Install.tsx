import { Capacitor } from '@capacitor/core'
import { Smartphone } from 'lucide-react'
import { useEffect, useState } from 'react'

type Prompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }
let saved: Prompt | null = null
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); saved = e as Prompt; window.dispatchEvent(new Event('can-install')) })
const standalone = () => Capacitor.isNativePlatform() || matchMedia('(display-mode: standalone)').matches

export default function Install() {
  const [p, setP] = useState(saved), [done, setDone] = useState(standalone)
  useEffect(() => { const f = () => setP(saved); window.addEventListener('can-install', f); return () => window.removeEventListener('can-install', f) }, [])
  if (done) return null
  const ios = /iPhone|iPad/.test(navigator.userAgent)
  return (
    <section className="wrap pt-16"><div className="flex flex-wrap items-center gap-x-8 gap-y-5 rounded-lg bg-field p-6 text-white sm:p-8">
      <Smartphone className="size-10 text-sun" aria-hidden />
      <div className="min-w-60 flex-1"><h2 className="text-2xl">Use CropScan as a mobile app</h2><p className="mt-1 text-white/85">{p ? 'Add it to your home screen. It opens full screen, and live scan works without internet.' : ios ? 'In Safari, tap Share, then Add to Home Screen.' : 'On your phone, open the browser menu and choose Install app or Add to Home screen.'}</p></div>
      {p && <button className="btn btn-main" onClick={async () => { await p.prompt(); if ((await p.userChoice).outcome === 'accepted') setDone(true); saved = null; setP(null) }}>Install app</button>}
    </div></section>
  )
}
