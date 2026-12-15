import { useEffect, useMemo, useState } from 'react'
import { useAppSettings, useCookedCounts, useFoods, useMealsSince, usePantryItems, useStockMoves } from './api'
import { addDays, toISO } from './dates'
import { COOKED_LOOKBACK, mealTimesOf, pantryOf } from './pantry'

/** The clock, a minute at a time, so meals drop out of the stock while the app is open. */
function useNow() {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const tick = () => setNow(Date.now())
    const t = setInterval(tick, 60_000)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(t)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [])
  return now
}

/** The stock as it stands right now. `ready` is false until everything it is worked out from is here. */
export function usePantry() {
  const foods = useFoods()
  const items = usePantryItems()
  const moves = useStockMoves()
  const cooked = useCookedCounts()
  const settings = useAppSettings()
  const first = moves.data?.[0]?.at
  const since = first ? addDays(toISO(new Date(first)), -COOKED_LOOKBACK) : null
  const meals = useMealsSince(since)
  const clock = useNow()

  const ready = !!foods.data && !!items.data && !!moves.data && !!cooked.data && settings.data !== undefined && (!since || !!meals.data)
  // A move saved between two ticks must not sit in the future.
  const now = Math.max(clock, moves.dataUpdatedAt, meals.dataUpdatedAt)
  const pantry = useMemo(
    () =>
      ready
        ? pantryOf({
            foods: foods.data!,
            items: items.data!,
            meals: meals.data ?? [],
            moves: moves.data!,
            cooked: cooked.data!,
            times: mealTimesOf(settings.data),
            now,
          })
        : null,
    [ready, foods.data, items.data, meals.data, moves.data, cooked.data, settings.data, now],
  )

  return {
    ready,
    foods: foods.data ?? [],
    items: items.data ?? [],
    stock: pantry?.stock ?? new Map(),
    batches: pantry?.batches ?? [],
    error: foods.error ?? items.error ?? moves.error ?? cooked.error ?? settings.error ?? meals.error,
  }
}
