export type Severity = 'None' | 'Mild' | 'Moderate' | 'Severe'
export type Match = { class: string; crop: string; disease: string; confidence: number }
export type Result = {
  id: number | null; saved: boolean; created: string; source: string; offline?: boolean
  class: string; crop: string; disease: string; disease_name: string; healthy: boolean
  confidence: number; uncertain: boolean; severity: Severity; top5: Match[]
  type: string; cause: string; symptoms: string; recommendation: string
  chemical_treatment: string[]; organic_treatment: string[]; prevention: string[]
  quality: { leaf_fraction: number; damage_fraction: number | null; tips: string[] }
  warnings: string[]; image?: string; heatmap?: string; resolution: string
  soil: Soil
  metrics: { inference_ms: number; latency_ms: number; throughput: number; memory_mb: number | null }
}
export type Soil = { region: string; soil: string; advice: string }
export type Disease = { class: string; crop: string; disease: string; type: string; cause: string; symptoms: string; recommendation: string; chemical: string[]; organic: string[]; prevention: string[] }
export type User = { id: number; name: string; email: string; is_admin: boolean; region: string; language: Lang; save_photos: boolean; created: string; scans?: number }
export type Lang = 'en' | 'hi' | 'kn'
export type ScanRow = { id: number; created: string; source: string; crop: string; disease: string; healthy: boolean; severity: Severity; confidence: number; thumb: string; region: string }
export type Count = { name: string; count: number }
export type Analytics = {
  total: number; healthy: number; diseased: number; avg_confidence: number
  diseases: Count[]; crops: Count[]; regions: Count[]; severity: Count[]
  daily: { day: string; healthy: number; diseased: number }[]
  performance: { avg: number; p50: number; p95: number; p99: number; max: number; throughput: number; peak_memory: number; series: { n: number; latency: number; confidence: number; memory: number }[] }
}
export type Score = { images: number; accuracy: number; top3: number; macro_f1: number }
export type Evaluation = { test: Score; fieldtest: Score; doctest: Score; history: { accuracy: number[]; val_accuracy: number[] }; per_class: { class: string; images: number; precision: number; recall: number; f1: number }[] }
