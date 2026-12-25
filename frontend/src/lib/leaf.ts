/** On-device model: used for live scanning and as an offline fallback. */
import type * as Ort from 'onnxruntime-web/wasm'
import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url'
import { ApiError, diseases, predict, soils } from './api'
import type { Disease, Result, Severity } from './types'

export const SIZE = 224
type Loaded = { ort: typeof Ort; session: Ort.InferenceSession; list: Disease[] }
let loading: Promise<Loaded> | null = null

export function loadModel(): Promise<Loaded> {
  return (loading ??= (async () => {
    const [ort, list] = await Promise.all([import('onnxruntime-web/wasm'), diseases()])
    ort.env.wasm.wasmPaths = { wasm: wasmUrl }
    ort.env.wasm.numThreads = 1
    const session = await ort.InferenceSession.create('/model/leaf_model.onnx', { executionProviders: ['wasm'] })
    return { ort, session, list }
  })().catch((e) => { loading = null; throw e }))
}

export const severity = (c: number, healthy: boolean): Severity => (healthy ? 'None' : c >= 0.85 ? 'Severe' : c >= 0.7 ? 'Moderate' : 'Mild')

/** Same colour rule as the server: hue 16 to 190 degrees, enough saturation and light. */
export function isPlant(r: number, g: number, b: number) {
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b)
  if (max < 30 || d === 0 || (d * 255) / max < 38) return false
  const h = max === r ? ((g - b) / d) * 60 : max === g ? 120 + ((b - r) / d) * 60 : 240 + ((r - g) / d) * 60
  return h >= 16 && h <= 190
}

export type Box = { x: number; y: number; w: number; h: number; fraction: number }
/** Largest plant-coloured region on a coarse grid, as fractions of the frame. */
export function findLeaf(px: Uint8ClampedArray, size: number): Box | null {
  const n = 28, cell = size / n, on = new Uint8Array(n * n)
  let plant = 0
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let c = 0
    for (let k = 0; k < 9; k++) {
      const i = (Math.floor((y + ((k / 3) | 0) / 3) * cell) * size + Math.floor((x + (k % 3) / 3) * cell)) * 4
      if (isPlant(px[i], px[i + 1], px[i + 2])) c++
    }
    if (c >= 5) { on[y * n + x] = 1; plant++ }
  }
  let best: number[] = []
  for (let s = 0; s < on.length; s++) {
    if (on[s] !== 1) continue
    const seen = [s]; on[s] = 2
    for (let q = 0; q < seen.length; q++) {
      const p = seen[q], x = p % n
      for (const t of [x > 0 ? p - 1 : -1, x < n - 1 ? p + 1 : -1, p - n, p + n]) if (t >= 0 && t < on.length && on[t] === 1) { on[t] = 2; seen.push(t) }
    }
    if (seen.length > best.length) best = seen
  }
  if (best.length < n * n * 0.04) return null
  const xs = best.map((p) => p % n), ys = best.map((p) => (p / n) | 0)
  const x0 = Math.min(...xs), y0 = Math.min(...ys)
  return { x: x0 / n, y: y0 / n, w: (Math.max(...xs) + 1 - x0) / n, h: (Math.max(...ys) + 1 - y0) / n, fraction: plant / (n * n) }
}

type Source = HTMLCanvasElement | HTMLVideoElement | ImageBitmap
const dims = (s: Source) => (s instanceof HTMLVideoElement ? [s.videoWidth, s.videoHeight] : [s.width, s.height])
const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }

export function toCanvas(src: Source, side = 1280) {
  const [w, h] = dims(src), k = Math.min(1, side / Math.max(w, h))
  const c = canvas(Math.round(w * k), Math.round(h * k)), g = c.getContext('2d')!
  g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, c.width, c.height)
  return c
}
export const toBlob = (c: HTMLCanvasElement) => new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('The photo could not be prepared.'))), 'image/jpeg', 0.9))

export function pixels(src: Source) {
  // Halve first so the final resize averages pixels like the server does.
  let c = toCanvas(src)
  while (Math.min(c.width, c.height) > SIZE * 2) { const n = canvas(c.width >> 1, c.height >> 1); n.getContext('2d')!.drawImage(c, 0, 0, n.width, n.height); c = n }
  const s = canvas(SIZE, SIZE), g = s.getContext('2d', { willReadFrequently: true })!
  g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, SIZE, SIZE)
  return g.getImageData(0, 0, SIZE, SIZE).data
}

export async function infer(px: Uint8ClampedArray) {
  const { ort, session, list } = await loadModel()
  const x = new Float32Array(SIZE * SIZE * 3)
  for (let i = 0, j = 0; i < px.length; i += 4) { x[j++] = px[i] / 255; x[j++] = px[i + 1] / 255; x[j++] = px[i + 2] / 255 }
  const out = await session.run({ [session.inputNames[0]]: new ort.Tensor('float32', x, [1, SIZE, SIZE, 3]) })
  return { probs: out.probs.data as Float32Array, cams: out.cams.data as Float32Array, list }
}

function heat(src: HTMLCanvasElement, cams: Float32Array, cls: number) {
  const v = Array.from({ length: 49 }, (_, i) => Math.max(0, cams[i * 38 + cls])), top = Math.max(...v, 1e-9)
  const s = canvas(7, 7), g = s.getContext('2d')!, im = g.createImageData(7, 7)
  v.forEach((a, i) => { const h = a / top, hot = Math.max(0, h * 2 - 1); im.data.set([90 + 165 * Math.min(1, h * 1.7), 25 + 60 * h + 125 * hot, 70 - 45 * h, 40 + 165 * h], i * 4) })
  g.putImageData(im, 0, 0)
  const o = toCanvas(src, 640), c = o.getContext('2d')!
  c.fillStyle = 'rgba(10,8,30,.45)'; c.fillRect(0, 0, o.width, o.height)
  c.imageSmoothingQuality = 'high'; c.drawImage(s, 0, 0, o.width, o.height)
  return o.toDataURL('image/jpeg', 0.84)
}

export async function predictOffline(src: HTMLCanvasElement, crop: string, region: string, source: string): Promise<Result> {
  const t0 = performance.now(), px = pixels(src), leaf = findLeaf(px, SIZE)
  if (!leaf) throw Object.assign(new Error('No leaf found in this photo. Fill the frame with one leaf and try again.'), { code: 'no_leaf' })
  const t1 = performance.now(), { probs, cams, list } = await infer(px), t2 = performance.now()
  const warnings: string[] = []
  let p = Array.from(probs)
  if (crop) {
    const keep = list.map((d) => d.crop === crop), mass = p.reduce((a, v, i) => a + (keep[i] ? v : 0), 0)
    if (mass < 0.3) warnings.push(`This does not look much like ${crop}. Check the crop you selected.`)
    p = p.map((v, i) => (keep[i] ? (mass < 0.3 ? v : v / mass) : 0))
  }
  const order = p.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]).slice(0, 5).filter((o) => o[0] > 0)
  const [conf, best] = order[0], d = list[best], healthy = d.disease === 'Healthy'
  if (conf < 0.5) warnings.push('The model is not sure. Take a closer photo of one leaf in daylight, or ask an expert.')
  const ground = await soils(), ms = t2 - t0
  return {
    id: null, saved: false, offline: true, created: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC', source,
    class: d.class, crop: d.crop, disease: d.disease, disease_name: `${d.crop}: ${d.disease}`, healthy, confidence: conf, uncertain: conf < 0.5,
    severity: severity(conf, healthy), top5: order.map(([v, i]) => ({ class: list[i].class, crop: list[i].crop, disease: list[i].disease, confidence: v })),
    type: d.type, cause: d.cause, symptoms: d.symptoms, recommendation: d.recommendation, chemical_treatment: d.chemical, organic_treatment: d.organic, prevention: d.prevention,
    quality: { leaf_fraction: leaf.fraction, damage_fraction: null, tips: [] }, warnings, image: toCanvas(src, 640).toDataURL('image/jpeg', 0.84), heatmap: heat(src, cams, best),
    resolution: `${src.width} x ${src.height}`, soil: ground.find((s) => s.region === region) ?? ground[ground.length - 1],
    metrics: { inference_ms: Math.round(t2 - t1), latency_ms: Math.round(ms), throughput: +(1000 / ms).toFixed(2), memory_mb: null },
  }
}

/** Server first, then the on-device model if the server cannot be reached. */
export async function analyze(c: HTMLCanvasElement, o: { crop: string; region: string; source: string; force?: boolean }): Promise<Result> {
  try { return await predict(await toBlob(c), o) }
  catch (e) {
    if (!(e instanceof ApiError) || e.code !== 'offline') throw e
    try { return await predictOffline(c, o.crop, o.region, o.source) } catch (x) { throw (x as { code?: string }).code ? x : e }
  }
}
export async function openPhoto(b: Blob) {
  if (b.size > 25e6) throw new Error('This photo is larger than 25 MB. Choose a smaller one.')
  try { return toCanvas(await createImageBitmap(b, { imageOrientation: 'from-image' })) }
  catch { throw new Error('This file could not be opened as a photo. Use a JPG or PNG.') }
}
