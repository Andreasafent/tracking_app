import { Archive, ArchiveRestore, LogOut, Pencil, Plus, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { MealTimeSettings } from '../components/MealTimeSettings'
import { PageHeader } from '../components/PageHeader'
import { ReminderSettings } from '../components/ReminderSettings'
import { Button, DateInput, ErrorNote, Field, NumberInput, Select, Sheet, TextInput, Widget } from '../components/ui'
import { useActivities, useActivityUsage, useAppSettings, useDeleteRow, useSaveAppSettings, useSaveRow } from '../lib/api'
import { DEFAULT_LIMITS, type Limits } from '../lib/consistency'
import type { Activity } from '../lib/database.types'
import { DEFAULT_COUNTDOWN, today } from '../lib/dates'
import { num } from '../lib/format'
import { supabase } from '../lib/supabase'

type Unit = 'none' | 'km' | 'm'

const UNITS: { value: Unit; label: string }[] = [
  { value: 'none', label: 'Καμία' },
  { value: 'km', label: 'km' },
  { value: 'm', label: 'm' },
]

export function SettingsPage() {
  const activities = useActivities().data ?? []
  const save = useSaveRow('activities')
  const [name, setName] = useState('')
  const [unit, setUnit] = useState<Unit>('none')
  const [editing, setEditing] = useState<Activity | null>(null)

  return (
    <div className="space-y-3">
      <PageHeader title="Ρυθμίσεις" sub="δραστηριότητες και λογαριασμός" />

      <Widget title="Δραστηριότητες">
        <ErrorNote error={save.error} />
        <ul className="divide-y divide-line">
          {activities.map((a) => (
            <li key={a.id} className="flex items-center gap-3 py-2.5">
              <button
                type="button"
                onClick={() => setEditing(a)}
                className="ui-row -ml-2 flex min-w-0 flex-1 items-center gap-2 rounded-xl px-2 py-1.5 text-left transition hover:bg-surface-2"
              >
                <span className={a.archived ? 'flex-1 truncate text-sm text-muted line-through' : 'flex-1 truncate text-sm font-semibold'}>
                  {a.name}
                </span>
                <span className="text-xs text-muted">{a.distance_unit ?? 'χωρίς απόσταση'}</span>
                <Pencil size={13} className="shrink-0 text-muted" />
              </button>
              <button
                type="button"
                aria-label={a.archived ? 'Επαναφορά' : 'Απόκρυψη'}
                className="text-muted transition hover:text-text active:scale-90"
                onClick={() => save.mutate({ id: a.id, name: a.name, archived: !a.archived })}
              >
                {a.archived ? <ArchiveRestore size={16} /> : <Archive size={16} />}
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-3 space-y-2 border-t border-line pt-3">
          <TextInput value={name} onChange={setName} placeholder="Νέα δραστηριότητα (π.χ. Περπάτημα)" />
          <Field label="Μονάδα απόστασης">
            <Select value={unit} onChange={setUnit} options={UNITS} />
          </Field>
          <Button
            variant="ghost"
            className="w-full"
            disabled={!name.trim() || save.isPending}
            onClick={() =>
              save.mutate(
                { name: name.trim(), distance_unit: unit === 'none' ? null : unit, sort: activities.length + 1 },
                { onSuccess: () => setName('') },
              )
            }
          >
            <Plus size={16} /> Προσθήκη
          </Button>
        </div>
      </Widget>

      <ReminderSettings />

      <MealTimeSettings />

      <CountdownSettings />

      <GoalSettings />

      <LimitSettings />

      <ActivitySheet activity={editing} onClose={() => setEditing(null)} />

      <Button variant="danger" className="w-full" onClick={() => supabase.auth.signOut()}>
        <LogOut size={16} /> Αποσύνδεση
      </Button>
    </div>
  )
}

function CountdownSettings() {
  const settings = useAppSettings()
  const save = useSaveAppSettings()
  // Show the chosen day straight away, while it is being saved.
  const value = (save.isPending ? save.variables?.countdown_date : settings.data?.countdown_date) ?? DEFAULT_COUNTDOWN
  return (
    <Widget title="Αντίστροφη μέτρηση">
      <ErrorNote error={settings.error ?? save.error} />
      <Field label="Ημερομηνία στόχος" hint="Το ΓΕΝΙΚΑ δείχνει πόσες μέρες μένουν">
        <DateInput value={value} onChange={(countdown_date) => save.mutate({ countdown_date })} />
      </Field>
    </Widget>
  )
}

/** The weight to reach by the target date above, and the day the "next kilo" counter on STREAK starts from. */
function GoalSettings() {
  const settings = useAppSettings()
  const save = useSaveAppSettings()
  const [goal, setGoal] = useState<number | null | undefined>(undefined)
  const [start, setStart] = useState<string | undefined>(undefined)
  const savedGoal = settings.data?.goal_weight ?? null
  const savedStart = settings.data?.kilo_start ?? today()
  const goalNow = goal === undefined ? savedGoal : goal
  const startNow = start ?? savedStart
  const changed = (goal !== undefined && goal !== savedGoal) || (start !== undefined && start !== savedStart)

  return (
    <Widget title="Στόχος βάρους">
      <ErrorNote error={settings.error ?? save.error} />
      <Field label="Στόχος κιλών" hint="Μέχρι την ημερομηνία στόχο της αντίστροφης μέτρησης">
        <NumberInput value={goalNow} onChange={setGoal} unit="kg" />
      </Field>
      <Field label="Μέτρηση λίπους από" hint="Από πότε μετράει το «επόμενο κιλό»">
        <DateInput value={startNow} onChange={setStart} />
      </Field>
      <Button
        variant="ghost"
        className="mt-3 w-full"
        disabled={!changed || save.isPending || (goalNow != null && goalNow <= 0)}
        onClick={() => save.mutate({ goal_weight: goalNow, kilo_start: startNow }, { onSuccess: () => (setGoal(undefined), setStart(undefined)) })}
      >
        Αποθήκευση στόχου
      </Button>
    </Widget>
  )
}

const LIMIT_FIELDS: { key: keyof Limits; label: string }[] = [
  { key: 'green_under', label: 'Πράσινο: κάτω από τον στόχο ως' },
  { key: 'green_over', label: 'Πράσινο: πάνω από τον στόχο ως' },
  { key: 'yellow_under', label: 'Κίτρινο: κάτω από τον στόχο ως' },
  { key: 'yellow_over', label: 'Κίτρινο: πάνω από τον στόχο ως' },
]

/** How far from the day's calorie target still counts as green or yellow on the STREAK page. */
function LimitSettings() {
  const settings = useAppSettings()
  const save = useSaveAppSettings()
  const [form, setForm] = useState<Partial<Record<keyof Limits, number | null>>>({})
  // What is typed, over what is saved, over the defaults. A cleared box stays empty.
  const value = (k: keyof Limits) => (k in form ? form[k]! : (settings.data?.[k] ?? DEFAULT_LIMITS[k]))
  const next = Object.fromEntries(LIMIT_FIELDS.map((f) => [f.key, value(f.key)])) as Record<keyof Limits, number | null>
  const complete = LIMIT_FIELDS.every((f) => next[f.key] != null && next[f.key]! >= 0)
  const ordered = complete && next.yellow_under! >= next.green_under! && next.yellow_over! >= next.green_over!
  const changed = Object.keys(form).length > 0

  return (
    <Widget title="Όρια STREAK">
      <ErrorNote error={settings.error ?? save.error} />
      {LIMIT_FIELDS.map((f) => (
        <Field key={f.key} label={f.label}>
          <NumberInput
            integer
            unit="kcal"
            value={value(f.key)}
            onChange={(v) => setForm((x) => ({ ...x, [f.key]: v == null ? null : Math.round(v) }))}
          />
        </Field>
      ))}
      <p className="mt-2 text-xs text-muted">Ό,τι βγαίνει έξω από τα κίτρινα όρια είναι κόκκινο.</p>
      {complete && !ordered && <p className="mt-1 text-xs text-warn">Το κίτρινο όριο δεν μπορεί να είναι μικρότερο από το πράσινο.</p>}
      <Button
        variant="ghost"
        className="mt-3 w-full"
        disabled={!changed || !ordered || save.isPending}
        onClick={() => save.mutate(next as Limits, { onSuccess: () => setForm({}) })}
      >
        Αποθήκευση ορίων
      </Button>
    </Widget>
  )
}

function ActivitySheet(props: { activity: Activity | null; onClose: () => void }) {
  const a = props.activity
  const save = useSaveRow('activities')
  const del = useDeleteRow('activities')
  const usage = useActivityUsage(a?.id ?? null)
  const used = usage.data ?? 0
  const [name, setName] = useState('')
  const [unit, setUnit] = useState<Unit>('none')
  const [confirmDelete, setConfirmDelete] = useState(false)
  useEffect(() => {
    if (!a) return
    setName(a.name)
    setUnit((a.distance_unit ?? 'none') as Unit)
    setConfirmDelete(false)
    save.reset()
    del.reset()
  }, [a])

  const unitChanged = !!a && (a.distance_unit ?? 'none') !== unit

  return (
    <Sheet
      open={!!a}
      onClose={props.onClose}
      title="Επεξεργασία δραστηριότητας"
      footer={
        <div className="flex gap-2">
          <Button
            variant="danger"
            disabled={!usage.isSuccess || used > 0 || del.isPending}
            onClick={() => (confirmDelete ? del.mutate(a!.id, { onSuccess: props.onClose }) : setConfirmDelete(true))}
          >
            {confirmDelete ? 'Διαγραφή;' : <Trash2 size={16} />}
          </Button>
          <Button
            className="flex-1"
            disabled={!name.trim() || save.isPending}
            onClick={() =>
              save.mutate(
                { id: a!.id, name: name.trim(), distance_unit: unit === 'none' ? null : unit },
                { onSuccess: props.onClose },
              )
            }
          >
            Αποθήκευση
          </Button>
        </div>
      }
    >
      <ErrorNote error={save.error ?? del.error ?? usage.error} />
      <TextInput value={name} onChange={setName} placeholder="Όνομα" />
      <Field label="Μονάδα απόστασης">
        <Select value={unit} onChange={setUnit} options={UNITS} />
      </Field>
      {unitChanged && used > 0 && (
        <p className="text-xs text-warn">
          Οι {num(used, 0)} προπονήσεις που υπάρχουν κρατούν τον αριθμό τους όπως είναι (δεν μετατρέπονται){unit === 'none' && ' και η απόσταση δεν θα εμφανίζεται'}.
        </p>
      )}
      {usage.isSuccess && used > 0 && (
        <p className="mt-3 text-xs text-muted">
          Χρησιμοποιείται σε {num(used, 0)} {used === 1 ? 'προπόνηση' : 'προπονήσεις'}, οπότε δεν διαγράφεται. Μπορείς να την
          αποκρύψεις από τη λίστα με το εικονίδιο αρχειοθέτησης.
        </p>
      )}
    </Sheet>
  )
}
