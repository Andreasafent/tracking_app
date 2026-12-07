// STREAK: each finished day gets a colour by how close the food was to that day's calorie target.
import type { Period, TrainingPlan } from './database.types'
import { addDays, eachDay, parseISO, statsWeek, type ISODate } from './dates'
import { intakeTarget } from './training'

export type Level = 'green' | 'yellow' | 'red'

/** kcal allowed below / above the target for each colour. */
export type Limits = { green_under: number; green_over: number; yellow_under: number; yellow_over: number }

export const DEFAULT_LIMITS: Limits = { green_under: 200, green_over: 50, yellow_under: 300, yellow_over: 100 }

export const LEVEL_NAME: Record<Level, string> = { green: 'Πράσινη', yellow: 'Κίτρινη', red: 'Κόκκινη' }

export function levelOf(diff: number, l: Limits): Level {
  if (diff >= -l.green_under && diff <= l.green_over) return 'green'
  if (diff >= -l.yellow_under && diff <= l.yellow_over) return 'yellow'
  return 'red'
}

export type Day = { date: ISODate; kcal: number; target: number; diff: number; level: Level }

/** The scored days: finished (before `today`), with food logged and a target to compare against. */
export function scoreDays(
  rows: { date: string | null; kcal: number | null }[],
  plans: TrainingPlan[],
  periods: Period[],
  limits: Limits,
  today: ISODate,
): Map<ISODate, Day> {
  const out = new Map<ISODate, Day>()
  for (const { date, kcal } of rows) {
    if (!date || !kcal || date >= today) continue
    const period = periods.find((p) => p.start_date <= date && p.end_date >= date)
    const target = intakeTarget(date, plans, period).kcal
    if (target == null) continue
    const diff = Math.round(kcal - target)
    out.set(date, { date, kcal: Math.round(kcal), target, diff, level: levelOf(diff, limits) })
  }
  return out
}

/**
 * A green day makes the streak longer, a yellow one keeps it, a red or unlogged one ends it.
 * `current` is the streak as it stands on `to`.
 */
export function streaks(days: Map<ISODate, Day>, from: ISODate, to: ISODate): { current: number; best: number } {
  let current = 0
  let best = 0
  for (const date of eachDay(from, to)) {
    const level = days.get(date)?.level
    if (level === 'green') best = Math.max(best, ++current)
    else if (level !== 'yellow') current = 0
  }
  return { current, best }
}

export type Tally = {
  green: number
  yellow: number
  red: number
  logged: number
  /** Green = 2 points, yellow = 1, as a percentage of the most possible; null with no days. */
  score: number | null
  redOver: number
  redUnder: number
}

export function tally(days: Day[]): Tally {
  const t = { green: 0, yellow: 0, red: 0, redOver: 0, redUnder: 0 }
  for (const d of days) {
    t[d.level]++
    if (d.level === 'red') t[d.diff > 0 ? 'redOver' : 'redUnder']++
  }
  const logged = days.length
  return { ...t, logged, score: logged ? Math.round(((2 * t.green + t.yellow) / (2 * logged)) * 100) : null }
}

export type Achievement = {
  id: string
  name: string
  /** The day it was first earned, or null while still open. */
  earned: ISODate | null
  have: number
  need: number
  /** Shown instead of "have/need" while open, for goals that are not a simple count. */
  note?: string
}

const goal = (id: string, name: string, earned: ISODate | undefined, have: number, need: number, note?: string): Achievement => ({
  id,
  name,
  earned: earned ?? null,
  have: Math.min(have, need),
  need,
  note,
})

/** Goes through the days from `from` to `to` once and notes when each streak / total / week goal was first met. */
function walk(days: Map<ISODate, Day>, from: ISODate, to: ISODate, streakGoals: number[], totalGoals: number[]) {
  const earned = new Map<string, ISODate>()
  const mark = (id: string, date: ISODate) => {
    if (!earned.has(id)) earned.set(id, date)
  }
  let run = 0
  let best = 0
  let greens = 0
  for (const date of eachDay(from, to)) {
    const level = days.get(date)?.level
    if (level === 'green') {
      run++
      greens++
      best = Math.max(best, run)
      for (const n of streakGoals) if (run >= n) mark(`streak${n}`, date)
      for (const n of totalGoals) if (greens >= n) mark(`total${n}`, date)
      // Saturday and the Sunday after it, both green.
      const before = addDays(date, -1)
      if (parseISO(date).getDay() === 0 && before >= from && days.get(before)?.level === 'green') mark('weekend', date)
    } else if (level !== 'yellow') run = 0

    // A stats week (Thursday to Wednesday) with all seven days logged and none red, judged on its last day.
    const week = statsWeek(date)
    if (date === week.to) {
      const all = eachDay(week.from, week.to).map((d) => days.get(d)?.level)
      if (all.every((l) => l === 'green' || l === 'yellow')) mark('week', date)
    }
  }
  const streakList = streakGoals.map((n) => goal(`streak${n}`, `Σερί ${n} ημερών`, earned.get(`streak${n}`), best, n))
  const totalList = totalGoals.map((n) => goal(`total${n}`, `${n} πράσινες μέρες`, earned.get(`total${n}`), greens, n))
  const week = goal('week', 'Εβδομάδα χωρίς κόκκινο', earned.get('week'), earned.has('week') ? 1 : 0, 1)
  const weekend = goal('weekend', 'Πράσινο Σαββατοκύριακο', earned.get('weekend'), earned.has('weekend') ? 1 : 0, 1)
  return { streakList, totalList, week, weekend }
}

/** The milestones of a year: only the days between `from` and `to` count. */
export function yearAchievements(days: Map<ISODate, Day>, from: ISODate, to: ISODate): Achievement[] {
  const w = walk(days, from, to, [3, 7, 14, 30], [10, 50, 100, 200])
  return [...w.streakList, w.week, ...w.totalList]
}

/**
 * The milestones of one month (`from`–`to`). Full logging and beating the previous month's score
 * are only decided once the month is over.
 */
export function monthAchievements(
  days: Map<ISODate, Day>,
  from: ISODate,
  to: ISODate,
  today: ISODate,
  prevScore: number | null,
): Achievement[] {
  const over = to < today
  const end = over ? to : addDays(today, -1)
  const w = walk(days, from, end, [3, 5, 7], [10, 20])

  const month = eachDay(from, to)
  const logged = month.filter((d) => days.has(d)).length
  const missed = month.some((d) => d <= end && !days.has(d))
  const full = goal(
    'full',
    'Πλήρης καταγραφή',
    over && !missed ? to : undefined,
    logged,
    month.length,
    missed ? `${logged}/${month.length} · υπάρχει κενή μέρα` : undefined,
  )

  const score = tally(month.flatMap((d) => days.get(d) ?? [])).score
  const beat = score != null && prevScore != null && score > prevScore
  const better = goal(
    'better',
    'Καλύτερος μήνας',
    over && beat ? to : undefined,
    score ?? 0,
    prevScore == null ? 100 : prevScore + 1,
    prevScore == null
      ? 'χωρίς προηγούμενο μήνα'
      : `${score == null ? '—' : `${score}%`} · ${over ? 'ήθελε' : 'στο τέλος θέλει'} πάνω από ${prevScore}%`,
  )

  return [...w.streakList, ...w.totalList, w.week, w.weekend, full, better]
}

/** Monday-first weeks covering a year, for the year grid. Days outside the year are null. */
export function yearWeeks(year: number): (ISODate | null)[][] {
  const first = `${year}-01-01`
  const last = `${year}-12-31`
  const mondayOffset = (new Date(year, 0, 1).getDay() + 6) % 7
  const weeks: (ISODate | null)[][] = []
  for (let start = addDays(first, -mondayOffset); start <= last; start = addDays(start, 7)) {
    weeks.push(eachDay(start, addDays(start, 6)).map((d) => (d >= first && d <= last ? d : null)))
  }
  return weeks
}
