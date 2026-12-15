// STREAK: how much fat the calorie balance has burned, and what a weight goal asks of each day.
import type { Achievement } from './consistency'
import { addDays, diffDays, eachDay, type ISODate } from './dates'
import { num } from './format'
import { KCAL_PER_KG } from './stats'

export type BalanceRow = { date: string | null; kcal: number | null; burned: number | null; weight: number | null }

/** kcal burned beyond what was eaten on each finished, logged day (negative: ate more than the burn). */
function dailyBalance(rows: BalanceRow[], from: ISODate, today: ISODate): Map<ISODate, number> {
  const out = new Map<ISODate, number>()
  for (const r of rows) {
    if (!r.date || r.date < from || r.date >= today || !r.kcal || r.burned == null) continue
    out.set(r.date, r.burned - r.kcal)
  }
  return out
}

export type Counter = {
  /** Days counted. */
  days: number
  /** kcal burned (positive) or put on (negative) since the start. */
  net: number
  /** Whole kilos already burned. */
  kilos: number
  /** kcal done towards the next kilo; 0 while behind the start. */
  into: number
  /** kcal still to go for the next kilo. */
  left: number
  /** Grams of fat burned in the current kilo, or put on while behind. */
  grams: number
}

/** Starts at 7700 kcal; every finished day's balance moves it, and each full 7700 counts a kilo and starts over. */
export function fatCounter(rows: BalanceRow[], start: ISODate, today: ISODate): Counter {
  const balance = dailyBalance(rows, start, today)
  const net = [...balance.values()].reduce((a, b) => a + b, 0)
  const kilos = net > 0 ? Math.floor(net / KCAL_PER_KG) : 0
  const into = net > 0 ? net - kilos * KCAL_PER_KG : 0
  return {
    days: balance.size,
    net,
    kilos,
    into,
    left: net >= 0 ? KCAL_PER_KG - into : KCAL_PER_KG - net,
    grams: Math.abs(net >= 0 ? into : net) / (KCAL_PER_KG / 1000),
  }
}

const KILO_GOALS = [1, 2, 3, 5, 10]

/** Each whole kilo burned since the start; earned on the day the running total first reached it. */
export function kiloAchievements(rows: BalanceRow[], start: ISODate, today: ISODate): Achievement[] {
  const balance = dailyBalance(rows, start, today)
  const earned = new Map<number, ISODate>()
  let total = 0
  let peak = 0
  for (const date of eachDay(start, addDays(today, -1))) {
    total += balance.get(date) ?? 0
    peak = Math.max(peak, total)
    for (const n of KILO_GOALS) if (total >= n * KCAL_PER_KG && !earned.has(n)) earned.set(n, date)
  }
  return KILO_GOALS.map((n) => ({
    id: `kilo${n}`,
    name: `${n} ${n === 1 ? 'κιλό' : 'κιλά'} λίπος`,
    earned: earned.get(n) ?? null,
    have: Math.min(peak, n * KCAL_PER_KG),
    need: n * KCAL_PER_KG,
    note: `${num(Math.max(peak, 0) / KCAL_PER_KG, 1)} / ${n} kg`,
  }))
}

const mean = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null)

/** Mean weight of the days `from`..`to`, or null with fewer than `min` weigh-ins. */
function weightMean(rows: BalanceRow[], from: ISODate, to: ISODate, min = 1): number | null {
  const v = rows.filter((r) => r.date && r.date >= from && r.date <= to && r.weight != null).map((r) => r.weight!)
  return v.length >= min ? mean(v) : null
}

/** The 7 days ending on `date`. */
export const weightOn = (rows: BalanceRow[], date: ISODate) => weightMean(rows, addDays(date, -6), date)

export type Plan = {
  weight: number
  goal: number
  /** kg still to lose; zero or less once reached. */
  toLose: number
  /** Days left until the target date, at least 1. */
  days: number
  /** Deficit needed on each of those days. */
  deficit: number
  /** The same, if tomorrow is a day at maintenance (no deficit). */
  deficitIfMissed: number | null
  /** Average burn and the intake that gives the needed deficit. */
  burn: number | null
  intake: number | null
  /** The deficit of the last 14 finished days. */
  actual: number | null
  /** Weight change per day over the last two weeks (negative while losing). */
  rate: number | null
  /** The day the goal is reached at that rate. */
  eta: ISODate | null
}

/** What the goal weight asks of each day until the target date. Null without a goal or a recent weight. */
export function goalPlan(rows: BalanceRow[], goal: number | null, target: ISODate, today: ISODate): Plan | null {
  const weight = weightOn(rows, today)
  if (!goal || weight == null) return null
  const toLose = weight - goal
  const days = Math.max(1, diffDays(target, today))
  const deficit = (Math.max(toLose, 0) * KCAL_PER_KG) / days

  const recent = [...dailyBalance(rows, addDays(today, -14), today)]
  const burns = rows.filter((r) => r.date && r.date >= addDays(today, -14) && r.date < today && r.burned != null).map((r) => r.burned!)
  const burn = mean(burns)

  // Two 7-day means whose centres are a week apart.
  const before = weightMean(rows, addDays(today, -13), addDays(today, -7), 2)
  const now = weightMean(rows, addDays(today, -6), today, 2)
  const rate = before != null && now != null ? (now - before) / 7 : null
  const eta = toLose > 0 && rate != null && rate < 0 ? addDays(today, Math.ceil(toLose / -rate)) : null

  return {
    weight,
    goal,
    toLose,
    days,
    deficit,
    deficitIfMissed: toLose > 0 && days > 1 ? (toLose * KCAL_PER_KG) / (days - 1) : null,
    burn,
    intake: burn != null ? burn - deficit : null,
    actual: recent.length >= 3 ? mean(recent.map(([, b]) => b)) : null,
    rate,
    eta,
  }
}

export type BurnCheck = {
  /** What the intake and the change in weight say the burn really is. */
  estimate: number
  /** The burn used for the same days (the periods' estimate or a day's own value). */
  used: number
}

/**
 * The burn that the last `window` finished days imply: what was eaten, plus what the body lost
 * (or minus what it gained), spread over the days between the two 7-day weight means.
 * Null without enough logged food or weigh-ins.
 */
export function burnCheck(rows: BalanceRow[], today: ISODate, window = 21): BurnCheck | null {
  const end = addDays(today, -1)
  const from = addDays(end, -(window - 1))
  const inWindow = rows.filter((r) => r.date && r.date >= from && r.date <= end)
  const fed = inWindow.filter((r) => r.kcal && r.burned != null)
  const first = weightMean(rows, from, addDays(from, 6), 2)
  const last = weightMean(rows, addDays(end, -6), end, 2)
  if (fed.length < window * 0.6 || first == null || last == null) return null
  const eaten = mean(fed.map((r) => r.kcal!))!
  return {
    estimate: eaten - ((last - first) * KCAL_PER_KG) / (window - 7),
    used: mean(fed.map((r) => r.burned!))!,
  }
}