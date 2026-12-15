// Generated from the Supabase schema (trimmed to the parts the app uses).
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack'

type DailyLogRow = {
  active_rest: boolean | null
  alcohol: boolean | null
  anxiety: number | null
  arm: number | null
  burn_override: number | null
  calf: number | null
  chest: number | null
  creatine: boolean | null
  date: string
  energy: number | null
  fatigue: number | null
  focus: number | null
  glutes: number | null
  hips: number | null
  hrv: number | null
  hunger: number | null
  injury: boolean | null
  mood: number | null
  motivation: number | null
  notes: string | null
  resting_hr: number | null
  sleep_hours: number | null
  sleep_hr: number | null
  sleep_quality: number | null
  sleepiness: number | null
  steps: number | null
  sugar: boolean | null
  thigh: number | null
  updated_at: string
  user_id: string
  waist: number | null
  water: number | null
  weight: number | null
}

type ActivityRow = {
  archived: boolean
  distance_unit: string | null
  id: string
  key: string | null
  name: string
  sort: number
  user_id: string
}

type FoodRow = {
  carbs: number
  fat: number
  id: string
  iron: number | null
  kcal: number
  name: string
  omega3: number | null
  per_amount: number
  protein: number
  stock_min: number | null
  stock_pieces: boolean
  unit: string
  user_id: string
}

type PantryItemRow = {
  created_at: string
  id: string
  name: string
  stock_min: number | null
  unit: string
  user_id: string
}

type StockMoveRow = {
  amount: number
  at: string
  food_id: string | null
  id: string
  item_id: string | null
  kind: 'count' | 'add' | 'use'
  unit: string
  user_id: string
}

type CookedCountRow = {
  at: string
  batch_key: string
  id: string
  portions: number
  user_id: string
}

type MealEntryRow = {
  carbs: number | null
  created_at: string
  date: string
  fat: number | null
  id: string
  items: Json | null
  kcal: number
  name: string | null
  protein: number | null
  servings: number
  slot: MealSlot
  user_id: string
}

type PeriodRow = {
  burn_estimate: number
  carbs_target: number | null
  fat_target: number | null
  created_at: string
  end_date: string
  id: string
  label: string | null
  notes: string | null
  protein_target: number
  start_date: string
  target_intake: number
  user_id: string
}

type RunPlanWeekRow = {
  end_date: string
  id: string
  notes: string | null
  start_date: string
  target_km: number | null
  target_long_run: number | null
  target_weight_days: number | null
  user_id: string
  week_no: number
}

type SavedMealRow = {
  created_at: string
  id: string
  items: Json
  name: string
  servings: number
  user_id: string
}

type ExerciseRow = {
  created_at: string
  id: string
  muscle_group: string
  name: string
  notes: string | null
  user_id: string
}

type ExerciseLogRow = {
  created_at: string
  date: string
  exercise_id: string
  id: string
  notes: string | null
  reps: number | null
  sets: number | null
  user_id: string
  weight: number | null
}

type PbDistanceRow = {
  created_at: string
  id: string
  legs: Json | null
  meters: number
  name: string
  sport: 'run' | 'triathlon'
  user_id: string
}

type DistanceEffortRow = {
  created_at: string
  date: string
  distance_id: string
  goal_sec: number | null
  id: string
  is_race: boolean
  notes: string | null
  race_name: string | null
  splits: Json | null
  time_sec: number | null
  user_id: string
}

type TrainingPlanRow = {
  created_at: string
  days: Json
  end_date: string
  id: string
  label: string | null
  start_date: string
  user_id: string
}

type WorkoutRow = {
  activity_id: string
  created_at: string
  date: string
  distance: number | null
  duration_min: number | null
  id: string
  notes: string | null
  rpe: number | null
  shoe_id: string | null
  user_id: string
}

type ShoeRow = {
  created_at: string
  id: string
  limit_km: number | null
  name: string
  retired: boolean
  start_km: number
  user_id: string
}

type JournalEntryRow = {
  body: string
  date: string
  updated_at: string
  user_id: string
}

type Recurrence = 'weekly' | 'monthly' | 'quarterly' | 'semiannual' | 'yearly'

type ExpenseCategoryRow = {
  color: string
  created_at: string
  id: string
  name: string
  sort: number
  user_id: string
}

type ExpenseProductRow = {
  active: boolean
  category_id: string | null
  created_at: string
  id: string
  name: string
  next_due: string | null
  recurrence: Recurrence | null
  unit_price: number | null
  user_id: string
}

type ExpenseRow = {
  amount: number
  category_id: string | null
  created_at: string
  date: string
  id: string
  name: string | null
  product_id: string | null
  quantity: number | null
  user_id: string
}

type PlannedPaymentRow = {
  amount: number | null
  category_id: string | null
  created_at: string
  due_date: string
  id: string
  name: string
  user_id: string
}

type ShoppingItemRow = {
  checked: boolean
  created_at: string
  food_id: string | null
  id: string
  name: string
  user_id: string
}

type PacerPlanRow = {
  created_at: string
  id: string
  name: string
  scenarios: Json
  segments: Json
  user_id: string
}

type PacerRunRow = {
  created_at: string
  id: string
  laps: Json
  plan_id: string | null
  run_date: string
  total_sec: number | null
  user_id: string
}

type BodyPhotoRow = {
  created_at: string
  id: string
  path: string
  taken_on: string
  thumb_path: string
  user_id: string
}

type ReminderRow = {
  auto_photo: boolean
  created_at: string
  done_through: string | null
  id: string
  lead_days: number
  name: string
  repeat_every: number
  repeat_unit: 'day' | 'week' | 'month' | null
  start_date: string
  user_id: string
}

type Nullable<T> = { [K in keyof T]: T[K] | null }
type InsertOf<T, Required extends keyof T> = Partial<T> & Pick<T, Required>

type AppSettingsRow = {
  user_id: string
  countdown_date: string | null
  green_under: number
  green_over: number
  yellow_under: number
  yellow_over: number
  goal_weight: number | null
  kilo_start: string | null
  breakfast_time: string
  lunch_time: string
  dinner_time: string
  snack_time: string
}

type Table<Row, Req extends keyof Row, Rel = []> = {
  Row: Row
  Insert: InsertOf<Row, Req>
  Update: Partial<Row>
  Relationships: Rel
}

type DailySummaryRow = Nullable<{
  user_id: string
  date: string
  weight: number
  kcal: number
  protein: number
  carbs: number
  fat: number
  target_intake: number
  protein_target: number
  burned: number
  remaining: number
  deficit: number
  creatine: boolean
  water: number
  alcohol: boolean
  sugar: boolean
  sleep_hours: number
  sleep_quality: number
  energy: number
  fatigue: number
  resting_hr: number
  sleep_hr: number
  hrv: number
  run_km: number
  run_min: number
  longest_run_km: number
  bike_km: number
  bike_min: number
  swim_m: number
  swim_min: number
  weights_min: number
  did_weights: boolean
  training_min: number
  rpe: number
  active_rest: boolean
  steps: number
  injury: boolean
  mood: number
  anxiety: number
  motivation: number
  focus: number
  hunger: number
  sleepiness: number
  waist: number
  chest: number
  hips: number
  thigh: number
  calf: number
  glutes: number
  arm: number
  carbs_target: number
  fat_target: number
}>

export type Database = {
  __InternalSupabase: { PostgrestVersion: '14.5' }
  public: {
    Tables: {
      activities: Table<ActivityRow, 'name'>
      app_settings: Table<AppSettingsRow, never>
      cooked_counts: Table<CookedCountRow, 'batch_key' | 'portions'>
      pantry_items: Table<PantryItemRow, 'name'>
      stock_moves: Table<StockMoveRow, 'kind' | 'amount' | 'unit'>
      body_photos: Table<BodyPhotoRow, 'taken_on' | 'path' | 'thumb_path'>
      daily_log: Table<DailyLogRow, 'date'>
      distance_efforts: Table<DistanceEffortRow, 'distance_id' | 'date'>
      exercise_logs: Table<ExerciseLogRow, 'exercise_id' | 'date'>
      exercises: Table<ExerciseRow, 'name' | 'muscle_group'>
      expense_categories: Table<ExpenseCategoryRow, 'name'>
      expense_products: Table<ExpenseProductRow, 'name'>
      expenses: Table<ExpenseRow, 'date' | 'amount'>
      foods: Table<FoodRow, 'name' | 'kcal'>
      journal_entries: Table<JournalEntryRow, 'date' | 'body'>
      meal_entries: Table<MealEntryRow, 'date' | 'slot'>
      pb_distances: Table<PbDistanceRow, 'name' | 'meters'>
      pacer_plans: Table<PacerPlanRow, 'name' | 'scenarios'>
      pacer_runs: Table<PacerRunRow, 'laps'>
      periods: Table<PeriodRow, 'start_date' | 'end_date' | 'target_intake' | 'burn_estimate'>
      planned_payments: Table<PlannedPaymentRow, 'name' | 'due_date'>
      reminders: Table<ReminderRow, 'name' | 'start_date'>
      run_plan_weeks: Table<RunPlanWeekRow, 'week_no' | 'start_date' | 'end_date'>
      shoes: Table<ShoeRow, 'name'>
      shopping_items: Table<ShoppingItemRow, 'name'>
      saved_meals: Table<SavedMealRow, 'name'>
      training_plans: Table<TrainingPlanRow, 'start_date' | 'end_date'>
      workouts: Table<
        WorkoutRow,
        'date' | 'activity_id',
        [
          {
            foreignKeyName: 'workouts_activity_id_fkey'
            columns: ['activity_id']
            isOneToOne: false
            referencedRelation: 'activities'
            referencedColumns: ['id']
          },
        ]
      >
    }
    Views: {
      daily_summary: { Row: DailySummaryRow; Relationships: [] }
    }
    Functions: { [_ in never]: never }
    Enums: { meal_slot: MealSlot }
    CompositeTypes: { [_ in never]: never }
  }
}

export type DailyLog = DailyLogRow
export type Activity = ActivityRow
export type Food = FoodRow
export type StockMove = StockMoveRow
export type PantryItem = PantryItemRow
export type CookedCount = CookedCountRow
export type MealEntry = MealEntryRow
export type Period = PeriodRow
export type RunPlanWeek = RunPlanWeekRow
export type SavedMeal = SavedMealRow
export type TrainingPlan = TrainingPlanRow
export type Exercise = ExerciseRow
export type ExerciseLog = ExerciseLogRow
export type PbDistance = PbDistanceRow
export type DistanceEffort = DistanceEffortRow
export type ExpenseCategory = ExpenseCategoryRow
export type ExpenseProduct = ExpenseProductRow
export type Expense = ExpenseRow
export type { Recurrence }
export type PlannedPayment = PlannedPaymentRow
export type ShoppingItem = ShoppingItemRow
export type PacerPlan = PacerPlanRow
export type PacerRun = PacerRunRow
export type Workout = WorkoutRow
export type Shoe = ShoeRow
export type JournalEntry = JournalEntryRow
export type BodyPhoto = BodyPhotoRow
export type Reminder = ReminderRow
export type DailySummary = DailySummaryRow
export type { MealSlot }
