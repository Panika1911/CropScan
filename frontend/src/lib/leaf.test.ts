import { describe, expect, it } from 'vitest'
import { daily, type Hour } from './risk'
import { findLeaf, isPlant, severity } from './leaf'

const day = (date: string, temp: number, humid: number): Hour[] => Array.from({ length: 24 }, (_, i) => ({ time: `${date}T${String(i).padStart(2, '0')}:00`, temp, rh: i < humid ? 95 : 60, rain: 0 }))
describe('late blight (Hutton criteria)', () => {
  it('alerts on the second of two suitable days', () => expect(daily([...day('2026-01-01', 14, 6), ...day('2026-01-02', 14, 6)]).map((d) => d.hutton)).toEqual([false, true]))
  it('needs 6 humid hours', () => expect(daily([...day('2026-01-01', 14, 6), ...day('2026-01-02', 14, 5)])[1].hutton).toBe(false))
  it('needs at least 10 degrees', () => expect(daily([...day('2026-01-01', 9, 9), ...day('2026-01-02', 14, 9)])[1].hutton).toBe(false))
})
describe('leaf finder', () => {
  it('knows plant colours', () => { expect(isPlant(60, 140, 50)).toBe(true); expect(isPlant(150, 100, 40)).toBe(true); expect(isPlant(128, 128, 128)).toBe(false); expect(isPlant(40, 70, 200)).toBe(false) })
  it('boxes the green area', () => {
    const n = 224, px = new Uint8ClampedArray(n * n * 4).fill(128)
    for (let y = 56; y < 168; y++) for (let x = 56; x < 168; x++) px.set([60, 140, 50, 255], (y * n + x) * 4)
    const b = findLeaf(px, n)!
    expect(b.x).toBeCloseTo(0.25, 1); expect(b.w).toBeCloseTo(0.5, 1)
    expect(findLeaf(new Uint8ClampedArray(n * n * 4).fill(128), n)).toBeNull()
  })
})
it('severity follows the report thresholds', () => expect([severity(0.85, false), severity(0.7, false), severity(0.69, false), severity(0.99, true)]).toEqual(['Severe', 'Moderate', 'Mild', 'None']))
