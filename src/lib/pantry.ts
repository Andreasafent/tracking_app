// The ΑΠΟΘΗΚΗ arithmetic. Nothing here is stored: stock is replayed from the hand-written moves and
// the meals whose time has passed, so correcting an old meal corrects the stock too.
import type { CookedCount, Food, MealEntry, MealSlot, PantryItem, StockMove } from './database.types'
import { addDays, parseISO, toISO, type ISODate } from './dates'
import { num } from './format'
import { foodOf, itemsOf } from './meals'

/** 'HH:MM' (the database adds ':SS') at which each meal counts as eaten. */
export type MealTimes = Record<MealSlot, string>
export const DEFAULT_MEAL_TIMES: MealTimes = { breakfast: '10:30', lunch: '15:00', dinner: '22:00', snack: '19:00' }

export const mealTimesOf = (
  s: Partial<Record<`${MealSlot}_time`, string | null>> | null | undefined,
): MealTimes => ({
  breakfast: s?.breakfast_time?.slice(0, 5) ?? DEFAULT_MEAL_TIMES.breakfast,
  lunch: s?.lunch_time?.slice(0, 5) ?? DEFAULT_MEAL_TIMES.lunch,
  dinner: s?.dinner_time?.slice(0, 5) ?? DEFAULT_MEAL_TIMES.dinner,
  snack: s?.snack_time?.slice(0, 5) ?? DEFAULT_MEAL_TIMES.snack,
})

/** Days ahead that "you will need" looks. */
export const AHEAD_DAYS = 7
/** Meals this long before the first count are still read, to know what was already cooked. */
export const COOKED_LOOKBACK = 14

export type StockUnit = 'g' | 'piece'
/** The unit a food's stock is kept in (a food weighed in MACROS can be counted by the piece). */
export const stockUnit = (f: Food): StockUnit => (f.stock_pieces || f.unit === 'piece' ? 'piece' : 'g')

/** A food's unit is 'g' or 'piece'; a pantry item's is whatever was typed. */
export const unitText = (unit: string) => (unit === 'piece' ? 'τεμ' : unit)
export const qtyText = (qty: number, unit: string) => `${num(qty, 1)} ${unitText(unit)}`

export interface Stock {
  /** The food's or the pantry item's id. */
  id: string
  name: string
  /** Exactly one of the two: a food from the foods table, or an item kept only in the ΑΠΟΘΗΚΗ. */
  food: Food | null
  item: PantryItem | null
  unit: string
  qty: number
  /** More was eaten than the stock had: the count is probably wrong. */
  check: boolean
  /** What the meals written for the next AHEAD_DAYS days will take. */
  needed: number
  /** The food asks to be warned about and is at or under its level. */
  low: boolean
}

/** Cooked servings of a recipe still waiting to be eaten. */
export interface Batch {
  key: string
  name: string
  portions: number
  cookedOn: ISODate
}

export interface Pantry {
  /** Only foods that have been counted or bought at least once, by food id. */
  stock: Map<string, Stock>
  batches: Batch[]
}

const EPS = 0.001
const round = (v: number) => Math.round(v * 100) / 100

export function cutoffAt(date: ISODate, slot: MealSlot, times: MealTimes): number {
  const [h, m] = times[slot].split(':').map(Number)
  const d = parseISO(date)
  d.setHours(h, m, 0, 0)
  return d.getTime()
}

/** Entries of the same recipe share the cooked servings: by name, or by ingredients when unnamed. */
export function batchKey(e: MealEntry): string {
  const name = e.name?.trim().toLowerCase()
  const what =
    name ||
    itemsOf(e.items)
      .map((i) => `${i.foodId ?? i.food}:${i.amount}`)
      .sort()
      .join(',')
  return `${e.servings}|${what}`
}

/** What one cooking (or one plain meal) takes out, per food id. */
function takes(e: MealEntry, foods: Food[]): Map<string, number> {
  const out = new Map<string, number>()
  for (const item of itemsOf(e.items)) {
    const food = foodOf(item, foods)
    if (!food || !item.amount) continue
    // Counted by the piece although MACROS weighs it: one piece per meal, whatever the grams.
    if (food.stock_pieces && food.unit !== 'piece') out.set(food.id, 1)
    else out.set(food.id, (out.get(food.id) ?? 0) + item.amount)
  }
  return out
}

type Event =
  | { t: number; order: 0; meal: MealEntry }
  | { t: number; order: 1; move: StockMove }
  | { t: number; order: 2; cooked: CookedCount }

export function pantryOf(input: {
  foods: Food[]
  items: PantryItem[]
  meals: MealEntry[]
  moves: StockMove[]
  cooked: CookedCount[]
  times: MealTimes
  now: number
}): Pantry {
  const { foods, times, now } = input
  const byId = new Map(foods.map((f) => [f.id, f]))
  const itemById = new Map(input.items.map((i) => [i.id, i]))
  const horizon = parseISO(addDays(toISO(new Date(now)), AHEAD_DAYS + 1)).getTime()

  const past: Event[] = []
  const future: { t: number; meal: MealEntry }[] = []
  for (const meal of input.meals) {
    const t = cutoffAt(meal.date, meal.slot, times)
    if (t <= now) past.push({ t, order: 0, meal })
    else if (t < horizon) future.push({ t, meal })
  }
  // Moves and corrections have happened, even if the clock that stamped them runs a little ahead.
  for (const move of input.moves) past.push({ t: Date.parse(move.at), order: 1, move })
  for (const cooked of input.cooked) past.push({ t: Date.parse(cooked.at), order: 2, cooked })
  // At the same instant the meal comes first: a count made then already includes it.
  const created = (e: Event) => ('meal' in e ? e.meal.created_at : '')
  past.sort((a, b) => a.t - b.t || a.order - b.order || created(a).localeCompare(created(b)))
  future.sort((a, b) => a.t - b.t || a.meal.created_at.localeCompare(b.meal.created_at))

  const stock = new Map<string, Stock>()
  const batches = new Map<string, Batch>()

  /** Returns what this entry takes from the stock, keeping track of cooked servings. */
  const eat = (meal: MealEntry, left: Map<string, Batch>): Map<string, number> | null => {
    if (!itemsOf(meal.items).length) return null
    if (meal.servings <= 1) return takes(meal, foods)
    const key = batchKey(meal)
    const batch = left.get(key)
    if (batch && batch.portions > EPS) {
      left.set(key, { ...batch, portions: Math.max(0, round(batch.portions - 1)) })
      return null
    }
    // Nothing cooked waiting: cook the whole recipe now and eat the first serving of it.
    left.set(key, { key, name: meal.name?.trim() || itemsOf(meal.items).map((i) => i.food).join(', '), portions: meal.servings - 1, cookedOn: meal.date })
    return takes(meal, foods)
  }

  for (const e of past) {
    if (e.order === 0) {
      for (const [id, amount] of eat(e.meal, batches) ?? []) {
        const s = stock.get(id)
        if (!s) continue
        const qty = s.qty - amount
        if (qty < -EPS) s.check = true
        s.qty = Math.max(0, round(qty))
      }
    } else if (e.order === 1) {
      const { move } = e
      const food = move.food_id ? byId.get(move.food_id) : undefined
      const item = move.item_id ? itemById.get(move.item_id) : undefined
      const owner = food
        ? { id: food.id, name: food.name, unit: stockUnit(food) as string, food, item: null }
        : item
          ? { id: item.id, name: item.name, unit: item.unit, food: null, item }
          : null
      if (!owner || move.unit !== owner.unit) continue
      let s = stock.get(owner.id)
      if (!s) {
        if (move.kind === 'use') continue
        s = { ...owner, qty: 0, check: false, needed: 0, low: false }
        stock.set(owner.id, s)
      }
      if (move.kind === 'use') {
        const qty = s.qty - move.amount
        if (qty < -EPS) s.check = true
        s.qty = Math.max(0, round(qty))
      } else {
        s.qty = round(move.kind === 'count' ? move.amount : s.qty + move.amount)
        s.check = false
      }
    } else {
      const batch = batches.get(e.cooked.batch_key)
      if (batch) batches.set(batch.key, { ...batch, portions: e.cooked.portions })
    }
  }

  // The meals written ahead, on a copy of what is cooked: only adds up what will be needed.
  const later = new Map(batches)
  for (const { meal } of future) {
    for (const [id, amount] of eat(meal, later) ?? []) {
      const s = stock.get(id)
      if (s) s.needed = round(s.needed + amount)
    }
  }

  // No level, no warning: each food opts in (0 warns only when it is finished).
  for (const s of stock.values()) {
    const min = s.food ? s.food.stock_min : s.item!.stock_min
    s.low = min != null && s.qty <= min + EPS
  }

  return { stock, batches: [...batches.values()].filter((b) => b.portions > EPS).sort((a, b) => a.cookedOn.localeCompare(b.cookedOn)) }
}
