import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { must, supabase } from './supabase'
import type { Database, DailyLog, Json, MealEntry, MealSlot } from './database.types'
import type { ISODate } from './dates'

type Tables = Database['public']['Tables']
type Insert<T extends keyof Tables> = Tables[T]['Insert']
type Update<T extends keyof Tables> = Tables[T]['Update']

// ─── Queries

/** One request returns at most 1000 rows, so long histories are read in pages. */
async function readAll<T>(page: (from: number, to: number) => Promise<T[] | null>): Promise<T[]> {
  const all: T[] = []
  for (let from = 0; ; from += 1000) {
    const rows = (await page(from, from + 999)) ?? []
    all.push(...rows)
    if (rows.length < 1000) return all
  }
}

/** All daily summaries in a date range (inclusive). Stats pages pull the whole year. */
export function useSummaries(from: ISODate, to: ISODate) {
  return useQuery({
    queryKey: ['summary', from, to],
    queryFn: async () =>
      must(await supabase.from('daily_summary').select('*').gte('date', from).lte('date', to).order('date')),
  })
}

/** Calories of every day there is, oldest first. Read in pages: one request returns at most 1000 rows. */
export function useIntakeHistory() {
  return useQuery({
    queryKey: ['summary', 'history'],
    queryFn: async () => {
      const all: { date: string | null; kcal: number | null }[] = []
      for (let from = 0; ; from += 1000) {
        const page = must(await supabase.from('daily_summary').select('date, kcal').order('date').range(from, from + 999))
        all.push(...(page ?? []))
        if ((page?.length ?? 0) < 1000) return all
      }
    },
  })
}

/** Date, intake, burn and weight of every day: what the fat counter and the weight goal need. */
export function useBalanceHistory() {
  return useQuery({
    queryKey: ['summary', 'balance'],
    queryFn: () =>
      readAll(async (from, to) =>
        must(await supabase.from('daily_summary').select('date, kcal, burned, weight').order('date').range(from, to)),
      ),
  })
}

export function useDailyLog(date: ISODate) {
  return useQuery({
    queryKey: ['daily_log', date],
    queryFn: async () => must(await supabase.from('daily_log').select('*').eq('date', date).maybeSingle()),
  })
}

export function useMeals(date: ISODate) {
  return useQuery({
    queryKey: ['meals', date],
    queryFn: async () =>
      must(await supabase.from('meal_entries').select('*').eq('date', date).order('created_at')),
  })
}

export function useMealEntry(id: string | null) {
  return useQuery({
    queryKey: ['meals', 'entry', id],
    enabled: !!id,
    queryFn: async () => must(await supabase.from('meal_entries').select('*').eq('id', id!).maybeSingle()),
  })
}

/** Every meal from a day on, including the ones written ahead. */
export function useMealsSince(from: ISODate | null) {
  return useQuery({
    queryKey: ['meals', 'since', from],
    enabled: !!from,
    queryFn: () =>
      readAll(async (a, b) =>
        must(await supabase.from('meal_entries').select('*').gte('date', from!).order('date').order('created_at').range(a, b)),
      ),
  })
}

export function useStockMoves() {
  return useQuery({
    queryKey: ['stock_moves'],
    queryFn: () => readAll(async (a, b) => must(await supabase.from('stock_moves').select('*').order('at').range(a, b))),
  })
}

export function usePantryItems() {
  return useQuery({
    queryKey: ['pantry_items'],
    queryFn: async () => must(await supabase.from('pantry_items').select('*').order('created_at')),
  })
}

/** Creates or updates a pantry item and returns it (a new item's first count needs its id). */
export function useSavePantryItem() {
  return useWrite(
    async ({ id, ...v }: Insert<'pantry_items'> & { id?: string }) =>
      id
        ? must(await supabase.from('pantry_items').update(v).eq('id', id).select().single())
        : must(await supabase.from('pantry_items').insert(v).select().single()),
    ['pantry_items'],
  )
}

/** Its counts go with it. */
export function useDeletePantryItem() {
  return useWrite(async (id: string) => must(await supabase.from('pantry_items').delete().eq('id', id)), ['pantry_items', 'stock_moves'])
}

export function useCookedCounts() {
  return useQuery({
    queryKey: ['cooked_counts'],
    queryFn: () => readAll(async (a, b) => must(await supabase.from('cooked_counts').select('*').order('at').range(a, b))),
  })
}

export function useWorkouts(date: ISODate) {
  return useQuery({
    queryKey: ['workouts', date],
    queryFn: async () =>
      must(await supabase.from('workouts').select('*').eq('date', date).order('created_at')),
  })
}

/** Every daily summary there is, oldest first (the correlations compare the whole history). */
export function useSummaryHistory() {
  return useQuery({
    queryKey: ['summary', 'all'],
    queryFn: () => readAll(async (from, to) => must(await supabase.from('daily_summary').select('*').order('date').range(from, to))),
  })
}

export function useShoes() {
  return useQuery({
    queryKey: ['shoes'],
    queryFn: async () => must(await supabase.from('shoes').select('*').order('retired').order('created_at')),
  })
}

/** Every workout done with a shoe, newest first. */
export function useShoeRuns() {
  return useQuery({
    queryKey: ['workouts', 'shoes'],
    queryFn: () =>
      readAll(async (from, to) =>
        must(await supabase.from('workouts').select('*').not('shoe_id', 'is', null).order('date', { ascending: false }).range(from, to)),
      ),
  })
}

export function useJournal(from: ISODate, to: ISODate) {
  return useQuery({
    queryKey: ['journal', from, to],
    queryFn: async () => must(await supabase.from('journal_entries').select('*').gte('date', from).lte('date', to).order('date')),
  })
}

/** The user's preferences; null until something has been saved. */
export function useAppSettings() {
  return useQuery({
    queryKey: ['app_settings'],
    queryFn: async () => must(await supabase.from('app_settings').select('*').maybeSingle()),
    staleTime: Infinity,
  })
}

export function useActivities() {
  return useQuery({
    queryKey: ['activities'],
    queryFn: async () => must(await supabase.from('activities').select('*').order('sort').order('name')),
    staleTime: Infinity,
  })
}

/** How many workouts use an activity (an activity in use can't be deleted, only hidden). */
export function useActivityUsage(id: string | null) {
  return useQuery({
    queryKey: ['workouts', 'usage', id],
    enabled: !!id,
    queryFn: async () => {
      const { count, error } = await supabase
        .from('workouts')
        .select('id', { count: 'exact', head: true })
        .eq('activity_id', id!)
      if (error) throw new Error(error.message)
      return count ?? 0
    },
  })
}

export function useFoods() {
  return useQuery({
    queryKey: ['foods'],
    queryFn: async () => must(await supabase.from('foods').select('*').order('name')),
    staleTime: Infinity,
  })
}

export function useSavedMeals() {
  return useQuery({
    queryKey: ['saved_meals'],
    queryFn: async () => must(await supabase.from('saved_meals').select('*').order('name')),
  })
}

export function usePeriods() {
  return useQuery({
    queryKey: ['periods'],
    queryFn: async () => must(await supabase.from('periods').select('*').order('start_date')),
  })
}

export function useTrainingPlans() {
  return useQuery({
    queryKey: ['training_plans'],
    queryFn: async () => must(await supabase.from('training_plans').select('*').order('start_date')),
  })
}

export function useExercises() {
  return useQuery({
    queryKey: ['exercises'],
    queryFn: async () => must(await supabase.from('exercises').select('*').order('name')),
  })
}

/** Every strength log, oldest first (single user, so the whole history is small). */
export function useExerciseLogs() {
  return useQuery({
    queryKey: ['exercise_logs'],
    queryFn: async () => must(await supabase.from('exercise_logs').select('*').order('date')),
  })
}

export function usePbDistances() {
  return useQuery({
    queryKey: ['pb_distances'],
    queryFn: async () => must(await supabase.from('pb_distances').select('*').order('meters')),
  })
}

/** Every distance effort and race, oldest first. */
export function useDistanceEfforts() {
  return useQuery({
    queryKey: ['distance_efforts'],
    queryFn: async () => must(await supabase.from('distance_efforts').select('*').order('date').order('created_at')),
  })
}

export function useExpenseCategories() {
  return useQuery({
    queryKey: ['expense_categories'],
    queryFn: async () => must(await supabase.from('expense_categories').select('*').order('sort').order('name')),
  })
}

export function useExpenseProducts() {
  return useQuery({
    queryKey: ['expense_products'],
    queryFn: async () => must(await supabase.from('expense_products').select('*').order('name')),
  })
}

/** Expenses in a date range (inclusive), oldest first. */
export function useExpenses(from: ISODate, to: ISODate) {
  return useQuery({
    queryKey: ['expenses', from, to],
    queryFn: async () =>
      must(await supabase.from('expenses').select('*').gte('date', from).lte('date', to).order('date').order('created_at')),
  })
}

export function usePacerPlans() {
  return useQuery({
    queryKey: ['pacer_plans'],
    queryFn: async () => must(await supabase.from('pacer_plans').select('*').order('created_at')),
  })
}

export function usePacerRuns() {
  return useQuery({
    queryKey: ['pacer_runs'],
    queryFn: async () => must(await supabase.from('pacer_runs').select('*').order('run_date', { ascending: false }).order('created_at', { ascending: false })),
  })
}

export function useShoppingItems() {
  return useQuery({
    queryKey: ['shopping_items'],
    queryFn: async () => must(await supabase.from('shopping_items').select('*').order('created_at')),
  })
}

/** One-off payments still to be made, soonest first. */
export function usePlannedPayments() {
  return useQuery({
    queryKey: ['planned_payments'],
    queryFn: async () => must(await supabase.from('planned_payments').select('*').order('due_date').order('created_at')),
  })
}

export function useReminders() {
  return useQuery({
    queryKey: ['reminders'],
    queryFn: async () => must(await supabase.from('reminders').select('*').order('created_at')),
  })
}

export function useRunPlan() {
  return useQuery({
    queryKey: ['run_plan'],
    queryFn: async () => must(await supabase.from('run_plan_weeks').select('*').order('week_no')),
  })
}

// ─── Mutations. Every write invalidates the summaries, since they're all derived.

function useWrite<V, R = unknown>(fn: (v: V) => Promise<R>, keys: string[]) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      for (const k of [...keys, 'summary']) qc.invalidateQueries({ queryKey: [k] })
    },
  })
}

export function useSaveAppSettings() {
  return useWrite(
    async (v: Update<'app_settings'>) => must(await supabase.from('app_settings').upsert(v, { onConflict: 'user_id' })),
    ['app_settings'],
  )
}

export const MEASUREMENTS = ['waist', 'chest', 'hips', 'thigh', 'calf', 'glutes', 'arm'] as const
export type Measurement = (typeof MEASUREMENTS)[number]
export type LastMeasurements = Partial<Record<Measurement, { value: number; date: ISODate }>>

/** For each body measurement, the latest value recorded before `date` (they need not be from the same day). */
export function useLastMeasurements(date: ISODate) {
  return useQuery({
    queryKey: ['daily_log', 'measurements', date],
    queryFn: async () => {
      const rows = must(
        await supabase
          .from('daily_log')
          .select('*')
          .lt('date', date)
          .or(MEASUREMENTS.map((k) => `${k}.not.is.null`).join(','))
          .order('date', { ascending: false })
          .limit(100),
      )
      const out: LastMeasurements = {}
      for (const k of MEASUREMENTS) {
        const row = rows?.find((r) => r[k] != null)
        if (row) out[k] = { value: row[k]!, date: row.date }
      }
      return out
    },
  })
}

export function useSaveDailyLog() {
  return useWrite(
    async (v: Partial<DailyLog> & { date: ISODate }) =>
      must(await supabase.from('daily_log').upsert({ ...v, updated_at: new Date().toISOString() }, { onConflict: 'user_id,date' })),
    ['daily_log'],
  )
}

export type MealInput = {
  date: ISODate
  slot: MealSlot
  name?: string | null
  kcal: number
  protein?: number | null
  carbs?: number | null
  fat?: number | null
  items?: Json | null
  servings?: number
}

export function useSaveMeal() {
  return useWrite(
    async ({ id, ...v }: MealInput & { id?: string }) =>
      id
        ? must(await supabase.from('meal_entries').update(v).eq('id', id))
        : must(await supabase.from('meal_entries').insert(v)),
    ['meals'],
  )
}

/** Copies meal entries (e.g. yesterday's breakfast) onto another date as new entries. */
export function useCopyMeals() {
  return useWrite(
    async ({ entries, date }: { entries: MealEntry[]; date: ISODate }) =>
      must(
        await supabase.from('meal_entries').insert(
          entries.map((e) => ({
            date,
            slot: e.slot,
            name: e.name,
            kcal: e.kcal,
            protein: e.protein,
            carbs: e.carbs,
            fat: e.fat,
            items: e.items,
            servings: e.servings,
          })),
        ),
      ),
    ['meals'],
  )
}

export function useDeleteMeal() {
  return useWrite(async (id: string) => must(await supabase.from('meal_entries').delete().eq('id', id)), ['meals'])
}

export function useSaveWorkout() {
  return useWrite(
    async ({ id, ...v }: Insert<'workouts'> & { id?: string }) =>
      id
        ? must(await supabase.from('workouts').update(v).eq('id', id))
        : must(await supabase.from('workouts').insert(v)),
    ['workouts'],
  )
}

export function useDeleteWorkout() {
  return useWrite(async (id: string) => must(await supabase.from('workouts').delete().eq('id', id)), ['workouts'])
}

/** Creates an exercise and returns it, so its first log can be saved right after. */
export function useCreateExercise() {
  return useWrite(
    async (v: Insert<'exercises'>) => must(await supabase.from('exercises').insert(v).select().single()),
    ['exercises'],
  )
}

/** One log per exercise per day: saving a day again corrects it, other days stay as history. */
export function useSaveExerciseLog() {
  return useWrite(
    async (v: Insert<'exercise_logs'>) =>
      must(await supabase.from('exercise_logs').upsert(v, { onConflict: 'exercise_id,date' })),
    ['exercise_logs'],
  )
}

/** Creates one distance and returns it (a race on a custom distance needs its id). */
export function useCreateDistance() {
  return useWrite(
    async (v: Insert<'pb_distances'>) => must(await supabase.from('pb_distances').insert(v).select().single()),
    ['pb_distances'],
  )
}

export function useAddDistances() {
  return useWrite(
    async (v: Insert<'pb_distances'>[]) => must(await supabase.from('pb_distances').insert(v)),
    ['pb_distances'],
  )
}

/** Ticks an item off. Optimistic, because it is used in a shop with bad signal and must feel instant. */
export function useToggleShopping() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, checked }: { id: string; checked: boolean }) =>
      must(await supabase.from('shopping_items').update({ checked }).eq('id', id)),
    onMutate: async ({ id, checked }) => {
      await qc.cancelQueries({ queryKey: ['shopping_items'] })
      const prev = qc.getQueryData<Tables['shopping_items']['Row'][]>(['shopping_items'])
      qc.setQueryData<Tables['shopping_items']['Row'][]>(['shopping_items'], (rows) =>
        rows?.map((r) => (r.id === id ? { ...r, checked } : r)),
      )
      return { prev }
    },
    onError: (_e, _v, ctx) => qc.setQueryData(['shopping_items'], ctx?.prev),
    onSettled: () => qc.invalidateQueries({ queryKey: ['shopping_items'] }),
  })
}

/** Removes every ticked item. */
export function useClearChecked() {
  return useWrite(async () => must(await supabase.from('shopping_items').delete().eq('checked', true)), ['shopping_items'])
}

/** One entry per day; saving an empty text removes the day's entry. */
export function useSaveJournal() {
  return useWrite(
    async ({ date, body }: { date: ISODate; body: string }) =>
      body.trim()
        ? must(
            await supabase
              .from('journal_entries')
              .upsert({ date, body: body.trimEnd(), updated_at: new Date().toISOString() }, { onConflict: 'user_id,date' }),
          )
        : must(await supabase.from('journal_entries').delete().eq('date', date)),
    ['journal'],
  )
}

/** Generic save/delete for the simple CRUD tables. */
type CrudTable =
  | 'foods'
  | 'expense_categories'
  | 'expense_products'
  | 'expenses'
  | 'pacer_plans'
  | 'pacer_runs'
  | 'shopping_items'
  | 'periods'
  | 'run_plan_weeks'
  | 'activities'
  | 'saved_meals'
  | 'training_plans'
  | 'exercises'
  | 'exercise_logs'
  | 'pb_distances'
  | 'distance_efforts'
  | 'body_photos'
  | 'reminders'
  | 'shoes'
  | 'planned_payments'
  | 'stock_moves'
  | 'cooked_counts'
const crudKey: Record<CrudTable, string> = {
  foods: 'foods',
  expense_categories: 'expense_categories',
  expense_products: 'expense_products',
  expenses: 'expenses',
  pacer_plans: 'pacer_plans',
  pacer_runs: 'pacer_runs',
  shopping_items: 'shopping_items',
  saved_meals: 'saved_meals',
  periods: 'periods',
  run_plan_weeks: 'run_plan',
  training_plans: 'training_plans',
  exercises: 'exercises',
  exercise_logs: 'exercise_logs',
  pb_distances: 'pb_distances',
  distance_efforts: 'distance_efforts',
  activities: 'activities',
  body_photos: 'body_photos',
  reminders: 'reminders',
  shoes: 'shoes',
  planned_payments: 'planned_payments',
  stock_moves: 'stock_moves',
  cooked_counts: 'cooked_counts',
}

export function useSaveRow<T extends CrudTable>(table: T) {
  return useWrite(async ({ id, ...v }: Insert<T> & Update<T> & { id?: string }) => {
    // The generic table name defeats supabase-js's per-table typing; values are typed by the caller.
    const q = supabase.from(table as 'foods')
    return id
      ? must(await q.update(v as Update<'foods'>).eq('id', id))
      : must(await q.insert(v as Insert<'foods'>))
  }, [crudKey[table]])
}

export function useDeleteRow(table: CrudTable) {
  return useWrite(async (id: string) => must(await supabase.from(table).delete().eq('id', id)), [crudKey[table]])
}
