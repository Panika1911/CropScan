import { useEffect, useRef, useState } from 'react'
import Reveal from './Reveal'

const VERT = `
attribute vec3 p; attribute vec4 c; attribute vec3 r;
uniform float t, form, size, aspect, beam, zoom; uniform vec2 tilt; uniform vec3 lens;
varying vec3 v; varying float a;
vec3 ramp(float h){ return h < .5 ? mix(vec3(.16,.07,.30), vec3(.85,.26,.24), h*2.) : mix(vec3(.85,.26,.24), vec3(1.,.80,.30), h*2.-1.); }
void main(){
  float k = clamp(form*1.5 - r.z*.5, 0., 1.); k = 1. - pow(1.-k, 3.);
  vec3 far = vec3((r.xy-.5)*vec2(3.6,3.), (r.z-.5)*2.6);
  vec3 q = mix(far, p, k);
  q.z += sin(q.x*2.6 + t*.9)*.035*k;
  float b = exp(-pow((q.y-beam)*16., 2.))*k;
  float d = distance(q.xy, lens.xy);
  float l = smoothstep(.56, .42, d)*lens.z*k;
  float edge = smoothstep(.05, .0, abs(d-.50))*lens.z*k;
  q.z += b*.07 + l*(.05 + c.a*.20);
  float cy = cos(tilt.x), sy = sin(tilt.x), cx = cos(tilt.y), sx = sin(tilt.y);
  q = vec3(q.x*cy + q.z*sy, q.y, q.z*cy - q.x*sy);
  q = vec3(q.x, q.y*cx - q.z*sx, q.z*cx + q.y*sx);
  float w = 3.2 - q.z;
  gl_Position = vec4(q.x*3.0*zoom/aspect, q.y*3.0*zoom, (w-3.2)*.25*w, w);
  gl_PointSize = size*zoom*(1. + b*.7 + l*.25)*3.2/w;
  float g = dot(c.rgb, vec3(.3,.6,.1));
  v = mix(c.rgb*1.22, ramp(smoothstep(.12, .98, c.a))*(.35 + g*1.5), l);
  v = mix(v, vec3(1.,.80,.33), clamp(b*.85 + edge*.8, 0., 1.));
  a = mix(.35, 1., k);
}`
const FRAG = `
precision mediump float; varying vec3 v; varying float a;
void main(){ vec2 d = gl_PointCoord-.5; float s = dot(d,d); if(s > .25) discard; gl_FragColor = vec4(v*(1.-s*.7), a); }`

/** The sample leaf as a cloud of about 30,000 points. A finger or pointer shows the model's heat map. */
export default function LeafCloud({ className = '' }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null), [failed, setFailed] = useState(false)
  useEffect(() => {
    const cv = ref.current!, gl = cv.getContext('webgl', { antialias: false, alpha: true, premultipliedAlpha: false, powerPreference: 'low-power' })
    if (!gl) { setFailed(true); return }
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    let raf = 0, dead = false, seen = true, count = 0, start = 0, last = 0
    const lens = { x: 0, y: 0, v: 0, on: false }, tilt = { x: 0, y: 0, tx: 0, ty: 0 }
    const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s }
    const pr = gl.createProgram()!
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr)
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { setFailed(true); return }
    gl.useProgram(pr); gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0)
    const u = Object.fromEntries(['t', 'form', 'size', 'aspect', 'beam', 'zoom', 'tilt', 'lens'].map((n) => [n, gl.getUniformLocation(pr, n)]))
    const zoom = () => Math.min(0.98, (cv.width / cv.height) * 0.98)

    const frame = (now: number) => {
      raf = 0
      if (dead || !count) return
      if (!start) start = now
      const s = (now - start) / 1000, dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now
      lens.v += ((lens.on ? 1 : 0) - lens.v) * Math.min(1, dt * 9)
      tilt.x += (tilt.tx + (still ? 0 : Math.sin(s * 0.5) * 0.22) - tilt.x) * Math.min(1, dt * 4)
      tilt.y += (tilt.ty - tilt.y) * Math.min(1, dt * 4)
      gl.viewport(0, 0, cv.width, cv.height); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.uniform1f(u.t, still ? 0 : s); gl.uniform1f(u.form, still ? 1 : Math.min(1, s / 2.2)); gl.uniform1f(u.aspect, cv.width / cv.height); gl.uniform1f(u.zoom, zoom())
      gl.uniform1f(u.size, (cv.height / 230) * 1.42); gl.uniform1f(u.beam, still ? 9 : 1.5 - ((Math.max(0, s - 2.2) % 5) / 5) * 3.4)
      gl.uniform2f(u.tilt, tilt.x, tilt.y); gl.uniform3f(u.lens, lens.x, lens.y, lens.v)
      gl.drawArrays(gl.POINTS, 0, count)
      if (!still || Math.abs((lens.on ? 1 : 0) - lens.v) > 0.01) play()
    }
    const play = () => { if (!raf && !dead && seen && !document.hidden) raf = requestAnimationFrame(frame) }
    const size = () => { const d = Math.min(devicePixelRatio || 1, 2), w = Math.round(cv.clientWidth * d), h = Math.round(cv.clientHeight * d); if (w && (cv.width !== w || cv.height !== h)) { cv.width = w; cv.height = h } play() }

    const im = new Image()
    im.onload = () => {
      if (dead) return
      const n = im.height, c = document.createElement('canvas'); c.width = im.width; c.height = n
      const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(im, 0, 0)
      const px = g.getImageData(0, 0, im.width, n).data, out: number[] = []
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const i = (y * im.width + x) * 4
        if (px[i + n * 8] < 128) continue
        const R = px[i] / 255, G = px[i + 1] / 255, B = px[i + 2] / 255, X = (x / n) * 2 - 1, Y = 1 - (y / n) * 2
        // Relief from brightness plus a gentle curl, so the leaf turns like a real one.
        out.push(X, Y, (0.3 * R + 0.6 * G + 0.1 * B) * 0.22 - 0.1 - X * X * 0.16 + Y * Y * 0.05, R, G, B, px[i + n * 4] / 255, Math.random(), Math.random(), Math.random())
      }
      count = out.length / 10
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.STATIC_DRAW)
      for (const [name, len, off] of [['p', 3, 0], ['c', 4, 3], ['r', 3, 7]] as const) { const a = gl.getAttribLocation(pr, name); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, len, gl.FLOAT, false, 40, off * 4) }
      size()
    }
    im.onerror = () => setFailed(true)
    im.src = '/samples/leaf-cloud.png'

    const move = (e: PointerEvent) => {
      const b = cv.getBoundingClientRect(), x = ((e.clientX - b.left) / b.width) * 2 - 1, y = 1 - ((e.clientY - b.top) / b.height) * 2, z = zoom()
      lens.x = (x * (b.width / b.height)) / (0.94 * z); lens.y = y / (0.94 * z); lens.on = true
      if (!still) { tilt.tx = x * 0.35; tilt.ty = -y * 0.25 }
      play()
    }
    const leave = () => { lens.on = false; tilt.tx = tilt.ty = 0; play() }
    const lost = (e: Event) => { e.preventDefault(); dead = true; setFailed(true) }
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; play() }), ro = new ResizeObserver(size)
    io.observe(cv); ro.observe(cv)
    cv.addEventListener('pointermove', move); cv.addEventListener('pointerdown', move); cv.addEventListener('pointerleave', leave); cv.addEventListener('pointercancel', leave); cv.addEventListener('webglcontextlost', lost); document.addEventListener('visibilitychange', play)
    return () => { dead = true; cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); document.removeEventListener('visibilitychange', play); cv.removeEventListener('pointermove', move); cv.removeEventListener('pointerdown', move); cv.removeEventListener('pointerleave', leave); cv.removeEventListener('pointercancel', leave); cv.removeEventListener('webglcontextlost', lost) }
  }, [])
  if (failed) return <Reveal photo="/samples/hero.jpg" heat="/samples/hero-heat.jpg" alt="Tomato leaf with early blight" className={className} />
  return <canvas ref={ref} role="img" aria-label="A tomato leaf with early blight, shown as a 3D cloud of points" className={`block size-full touch-pan-y ${className}`} />
}
