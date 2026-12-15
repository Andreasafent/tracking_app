import type { DailySummary } from './database.types'
import { addDays, statsWeek, type ISODate } from './dates'

/** better: which direction is the good one, for colouring a difference. */
export type Metric = {
  key: string
  label: string
  unit?: string
  digits: number
  better?: 'high' | 'low'
  yesNo?: boolean
  get: (d: DailySummary) => number | null
}

const field = (key: keyof DailySummary) => (d: DailySummary) => (d[key] == null ? null : Number(d[key]))
/** For totals where 0 means nothing was logged that day. */
const logged = (key: keyof DailySummary) => (d: DailySummary) => (Number(d[key]) > 0 ? Number(d[key]) : null)
const flag = (key: keyof DailySummary) => (d: DailySummary) => (d[key] == null ? null : d[key] ? 1 : 0)

export const METRICS: Metric[] = [
  { key: 'sleep_hours', label: 'Ώρες ύπνου', unit: 'h', digits: 1, better: 'high', get: logged('sleep_hours') },
  { key: 'sleep_quality', label: 'Ποιότητα ύπνου', digits: 1, better: 'high', get: field('sleep_quality') },
  { key: 'energy', label: 'Ενέργεια', digits: 1, better: 'high', get: field('energy') },
  { key: 'fatigue', label: 'Κούραση', digits: 1, better: 'low', get: field('fatigue') },
  { key: 'mood', label: 'Διάθεση', digits: 1, better: 'high', get: field('mood') },
  { key: 'anxiety', label: 'Άγχος', digits: 1, better: 'low', get: field('anxiety') },
  { key: 'motivation', label: 'Κίνητρο', digits: 1, better: 'high', get: field('motivation') },
  { key: 'focus', label: 'Συγκέντρωση', digits: 1, better: 'high', get: field('focus') },
  { key: 'hunger', label: 'Πείνα', digits: 1, better: 'low', get: field('hunger') },
  { key: 'sleepiness', label: 'Νύστα', digits: 1, better: 'low', get: field('sleepiness') },
  { key: 'resting_hr', label: 'Resting HR', unit: 'bpm', digits: 0, better: 'low', get: logged('resting_hr') },
  { key: 'kcal', label: 'Θερμίδες', unit: 'kcal', digits: 0, get: logged('kcal') },
  { key: 'protein', label: 'Πρωτεΐνη', unit: 'g', digits: 0, get: (d) => (Number(d.kcal) > 0 ? Number(d.protein) : null) },
  { key: 'water', label: 'Νερό', unit: 'lt', digits: 2, get: logged('water') },
  { key: 'steps', label: 'Βήματα', digits: 0, get: logged('steps') },
  { key: 'trained', label: 'Προπόνηση', digits: 0, yesNo: true, get: (d) => (Number(d.training_min) > 0 ? 1 : 0) },
  { key: 'training_min', label: 'Λεπτά προπόνησης', unit: 'min', digits: 0, get: (d) => Number(d.training_min ?? 0) },
  { key: 'alcohol', label: 'Αλκοόλ', digits: 0, yesNo: true, get: flag('alcohol') },
  { key: 'sugar', label: 'Ζάχαρη', digits: 0, yesNo: true, get: flag('sugar') },
]

export const metric = (key: string) => METRICS.find((m) => m.key === key)!

export type Days = Map<ISODate, DailySummary>

/** x of each day with y of the same day (lag 0) or of the day after (lag 1), where both exist. */
export function pairs(days: Days, x: Metric, y: Metric, lag: 0 | 1): [number, number][] {
  const out: [number, number][] = []
  for (const [date, d] of days) {
    const other = lag ? days.get(addDays(date, lag)) : d
    const a = x.get(d)
    const b = other ? y.get(other) : null
    if (a != null && b != null) out.push([a, b])
  }
  return out
}

const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length

/** A week with fewer logged days than this says too little about itself. */
const MIN_WEEK_DAYS = 3

/** Weekly averages of x and y, oldest first (Thursday→Wednesday). A yes/no value counts days per week. */
export function weekly(days: Days, x: Metric, y: Metric): { from: ISODate; x: number; y: number }[] {
  const weeks = new Map<ISODate, { x: number[]; y: number[] }>()
  for (const [date, d] of days) {
    const { from } = statsWeek(date)
    const w = weeks.get(from) ?? { x: [], y: [] }
    weeks.set(from, w)
    const a = x.get(d)
    const b = y.get(d)
    if (a != null) w.x.push(a)
    if (b != null) w.y.push(b)
  }
  const value = (m: Metric, v: number[]) => (m.yesNo ? mean(v) * 7 : mean(v))
  return [...weeks]
    .filter(([, w]) => w.x.length >= MIN_WEEK_DAYS && w.y.length >= MIN_WEEK_DAYS)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([from, w]) => ({ from, x: value(x, w.x), y: value(y, w.y) }))
}
const variance = (v: number[]) => {
  const m = mean(v)
  return v.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, v.length - 1)
}

export function median(v: number[]): number {
  const s = [...v].sort((a, b) => a - b)
  const i = s.length >> 1
  return s.length % 2 ? s[i] : (s[i - 1] + s[i]) / 2
}

/** Pearson's r; null when one side never changes. */
export function correlation(p: [number, number][]): number | null {
  if (p.length < 3) return null
  const mx = mean(p.map((v) => v[0]))
  const my = mean(p.map((v) => v[1]))
  let xy = 0
  let xx = 0
  let yy = 0
  for (const [x, y] of p) {
    xy += (x - mx) * (y - my)
    xx += (x - mx) ** 2
    yy += (y - my) ** 2
  }
  return xx && yy ? xy / Math.sqrt(xx * yy) : null
}

/** A group needs this many days before its average says anything. */
export const MIN_DAYS = 10
/** Differences under this share of the usual day-to-day spread are left out as noise. */
const MIN_EFFECT = 0.3

export type Effect = { outcome: Metric; with: number; without: number; nWith: number; nWithout: number; size: number }
export type Pattern = { key: string; title: string; versus: string; effects: Effect[] }

const FEELINGS = ['energy', 'fatigue', 'mood', 'anxiety', 'motivation', 'focus', 'hunger', 'sleepiness']
const AFTER = ['sleep_hours', 'sleep_quality', 'resting_hr', 'energy', 'fatigue', 'mood', 'hunger']

/** What is compared. Behaviour is matched with the day after it; last night's sleep with the same day. */
const QUESTIONS: { x: string; lag: 0 | 1; outcomes: string[]; title: (t: string) => string; versus: (t: string) => string }[] = [
  { x: 'sleep_hours', lag: 0, outcomes: FEELINGS, title: (t) => `Όταν κοιμάσαι ${t} ώρες ή παραπάνω`, versus: () => 'με λιγότερο ύπνο' },
  { x: 'sleep_quality', lag: 0, outcomes: FEELINGS, title: (t) => `Με ποιότητα ύπνου ${t} ή καλύτερη`, versus: () => 'με χειρότερο ύπνο' },
  { x: 'trained', lag: 1, outcomes: AFTER, title: () => 'Την επόμενη μέρα από προπόνηση', versus: () => 'μετά από ρεπό' },
  { x: 'alcohol', lag: 1, outcomes: AFTER, title: () => 'Την επόμενη μέρα από αλκοόλ', versus: () => 'μετά από μέρα χωρίς' },
  { x: 'sugar', lag: 1, outcomes: AFTER, title: () => 'Την επόμενη μέρα από ζάχαρη', versus: () => 'μετά από μέρα χωρίς' },
  { x: 'kcal', lag: 1, outcomes: AFTER, title: (t) => `Μετά από μέρα με ${t} θερμίδες ή παραπάνω`, versus: () => 'μετά από λιγότερες' },
  { x: 'water', lag: 1, outcomes: AFTER, title: (t) => `Μετά από μέρα με ${t} λίτρα νερό ή παραπάνω`, versus: () => 'μετά από λιγότερο' },
  { x: 'steps', lag: 0, outcomes: ['mood', 'energy', 'anxiety', 'focus'], title: (t) => `Τις μέρες με ${t} βήματα ή παραπάνω`, versus: () => 'με λιγότερα' },
]

export function patterns(days: Days): Pattern[] {
  const out: Pattern[] = []
  for (const q of QUESTIONS) {
    const x = metric(q.x)
    const values = [...days.values()].map((d) => x.get(d)).filter((v): v is number => v != null)
    if (!values.length) continue
    // Yes/no splits itself; a number splits at its usual (median) value.
    const cut = x.yesNo ? 1 : median(values)
    const effects: Effect[] = []
    for (const key of q.outcomes) {
      const outcome = metric(key)
      const p = pairs(days, x, outcome, q.lag)
      const a = p.filter((v) => v[0] >= cut).map((v) => v[1])
      const b = p.filter((v) => v[0] < cut).map((v) => v[1])
      if (a.length < MIN_DAYS || b.length < MIN_DAYS) continue
      const spread = Math.sqrt(((a.length - 1) * variance(a) + (b.length - 1) * variance(b)) / (a.length + b.length - 2))
      if (!spread) continue
      const size = (mean(a) - mean(b)) / spread
      if (Math.abs(size) >= MIN_EFFECT) effects.push({ outcome, with: mean(a), without: mean(b), nWith: a.length, nWithout: b.length, size })
    }
    if (!effects.length) continue
    effects.sort((a, b) => Math.abs(b.size) - Math.abs(a.size))
    const t = cut.toLocaleString('el-GR', { maximumFractionDigits: x.digits })
    out.push({ key: q.x, title: q.title(t), versus: q.versus(t), effects })
  }
  return out.sort((a, b) => Math.abs(b.effects[0].size) - Math.abs(a.effects[0].size))
}

export const strength = (size: number) => (Math.abs(size) >= 0.8 ? 'μεγάλη' : Math.abs(size) >= 0.5 ? 'μέτρια' : 'μικρή')

/** The average of y for up to five ranges of x, each holding a similar number of days. */
export function buckets(p: [number, number][], x: Metric): { label: string; value: number; n: number }[] {
  const fmt = (v: number) => v.toLocaleString('el-GR', { maximumFractionDigits: x.digits })
  const group = (rows: [number, number][], label: string) => ({ label, value: mean(rows.map((r) => r[1])), n: rows.length })
  if (x.yesNo) {
    return [
      [0, 'Όχι'],
      [1, 'Ναι'],
    ].flatMap(([v, label]) => {
      const rows = p.filter((r) => r[0] === v)
      return rows.length ? [group(rows, label as string)] : []
    })
  }
  const sorted = [...p].sort((a, b) => a[0] - b[0])
  const out: { label: string; value: number; n: number }[] = []
  const size = Math.ceil(sorted.length / 5)
  for (let i = 0; i < sorted.length; ) {
    let end = Math.min(i + size, sorted.length)
    // Days with the same x stay together.
    while (end < sorted.length && sorted[end][0] === sorted[end - 1][0]) end++
    const rows = sorted.slice(i, end)
    const lo = fmt(rows[0][0])
    const hi = fmt(rows[rows.length - 1][0])
    out.push(group(rows, lo === hi ? lo : `${lo}–${hi}`))
    i = end
  }
  return out
}
