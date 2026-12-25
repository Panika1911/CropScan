import type { ReactNode } from 'react'
import { Bar, BarChart, CartesianGrid, LabelList, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Analytics, Count } from '../lib/types'

const AX = { tick: { fill: '#4d6257', fontSize: 13 }, tickLine: false, axisLine: { stroke: '#cddaca' } }
const TIP = { contentStyle: { borderRadius: 8, border: '1px solid #cddaca', color: '#12261e' }, cursor: { fill: '#0b3b2e10' } }
export const Figure = ({ title, note, children, h = 240 }: { title: string; note?: string; children: ReactNode; h?: number }) => (
  <figure className="panel min-w-0"><figcaption><h3 className="text-lg">{title}</h3>{note && <p className="text-sm text-soft">{note}</p>}</figcaption><div className="mt-3" style={{ height: h }}><ResponsiveContainer width="100%" height="100%">{children as never}</ResponsiveContainer></div></figure>
)
export const Ranked = ({ title, data, note }: { title: string; data: Count[]; note?: string }) => (
  <Figure title={title} note={note} h={Math.max(90, data.length * 38 + 10)}>
    <BarChart data={data} layout="vertical" margin={{ right: 34, left: 0 }}><XAxis type="number" hide allowDecimals={false} /><YAxis type="category" dataKey="name" width={150} {...AX} axisLine={false} /><Tooltip {...TIP} /><Bar dataKey="count" name="Scans" fill="#2f7d4f" barSize={16} radius={[0, 4, 4, 0]} isAnimationActive={false}><LabelList dataKey="count" position="right" fill="#12261e" /></Bar></BarChart>
  </Figure>
)
export const Daily = ({ data }: { data: Analytics['daily'] }) => (
  <Figure title="Scans in the last 14 days">
    <BarChart data={data.map((d) => ({ ...d, day: new Date(d.day).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) }))} margin={{ left: -22 }}><CartesianGrid vertical={false} stroke="#dfe8dc" /><XAxis dataKey="day" {...AX} minTickGap={16} /><YAxis allowDecimals={false} {...AX} axisLine={false} /><Tooltip {...TIP} /><Legend iconType="square" formatter={(v) => <span style={{ color: '#12261e' }}>{v}</span>} /><Bar stackId="a" dataKey="healthy" name="Healthy" fill="#0f5a43" isAnimationActive={false} stroke="#f1f6ef" /><Bar stackId="a" dataKey="diseased" name="Diseased" fill="#e0a02a" isAnimationActive={false} stroke="#f1f6ef" /></BarChart>
  </Figure>
)
export const Trend = ({ title, data, k, unit, avg }: { title: string; data: Analytics['performance']['series']; k: 'latency' | 'confidence' | 'memory'; unit: string; avg?: number }) => (
  <Figure title={title} note={`Last ${data.length} scans, in ${unit}`} h={200}>
    <LineChart data={data} margin={{ left: -14, right: 10, top: 6 }}><CartesianGrid vertical={false} stroke="#dfe8dc" /><XAxis dataKey="n" {...AX} minTickGap={20} /><YAxis {...AX} axisLine={false} domain={k === 'confidence' ? [0, 100] : [0, 'auto']} /><Tooltip {...TIP} labelFormatter={(n) => `Scan ${n}`} />{avg !== undefined && <ReferenceLine y={avg} stroke="#9a5b00" strokeDasharray="5 4" label={{ value: 'average', fill: '#9a5b00', fontSize: 12, position: 'insideTopRight' }} />}<Line dataKey={k} name={unit} stroke="#2f7d4f" strokeWidth={2} dot={data.length < 25 ? { r: 3, fill: '#2f7d4f' } : false} isAnimationActive={false} /></LineChart>
  </Figure>
)
export const Stat = ({ label, value }: { label: string; value: string | number }) => <div><dt className="text-sm text-soft">{label}</dt><dd className="font-display text-3xl font-bold tabular-nums">{value}</dd></div>
export function Performance({ p }: { p: Analytics['performance'] }) {
  return (<>
    <h2 className="mt-14 text-2xl">System performance</h2>
    <dl className="mt-5 grid grid-cols-2 gap-6 sm:grid-cols-4"><Stat label="Average time" value={`${Math.round(p.avg)} ms`} /><Stat label="95% finish within" value={`${Math.round(p.p95)} ms`} /><Stat label="Throughput" value={`${p.throughput}/s`} /><Stat label="Peak memory" value={`${Math.round(p.peak_memory)} MB`} /></dl>
    <div className="mt-8 grid gap-10 md:grid-cols-2">
      <Trend title="Time per scan" data={p.series} k="latency" unit="ms" avg={p.avg} /><Trend title="Model confidence" data={p.series} k="confidence" unit="%" /><Trend title="Server memory" data={p.series} k="memory" unit="MB" />
      <Figure title="Time percentiles" note="In ms" h={200}><BarChart data={[{ name: 'p50', v: p.p50 }, { name: 'p95', v: p.p95 }, { name: 'p99', v: p.p99 }, { name: 'max', v: p.max }]} margin={{ top: 18 }}><XAxis dataKey="name" {...AX} /><Tooltip {...TIP} /><Bar dataKey="v" name="ms" fill="#2f7d4f" barSize={34} radius={[4, 4, 0, 0]} isAnimationActive={false}><LabelList dataKey="v" position="top" fill="#12261e" /></Bar></BarChart></Figure>
    </div></>)
}
