export type Hour = { time: string; temp: number; rh: number; rain: number }
export type Day = { date: string; min: number; max: number; humid: number; rain: number; blight: boolean; hutton: boolean; fungal: 'Low' | 'Medium' | 'High' }

/** Hutton criteria for late blight: two days in a row, each with a minimum of at least 10 °C and at least 6 hours at 90% humidity or more. */
export function daily(hours: Hour[]): Day[] {
  const by = new Map<string, Hour[]>()
  for (const h of hours) by.set(h.time.slice(0, 10), [...(by.get(h.time.slice(0, 10)) ?? []), h])
  const days: Day[] = [...by].map(([date, hs]) => {
    const min = Math.min(...hs.map((h) => h.temp)), max = Math.max(...hs.map((h) => h.temp)), humid = hs.filter((h) => h.rh >= 90).length
    const warm = hs.filter((h) => h.rh >= 85 && h.temp >= 15 && h.temp <= 30).length
    return { date, min, max, humid, rain: hs.reduce((a, h) => a + h.rain, 0), blight: min >= 10 && humid >= 6, hutton: false, fungal: warm >= 10 ? 'High' : warm >= 5 ? 'Medium' : 'Low' }
  })
  days.forEach((d, i) => { d.hutton = d.blight && !!days[i - 1]?.blight })
  return days
}
