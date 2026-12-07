import { Check } from 'lucide-react'
import clsx from 'clsx'
import { useEffect, useState } from 'react'
import { useCopyMeals, useMeals } from '../lib/api'
import type { MealSlot } from '../lib/database.types'
import { addDays, relativeDayLabel, type ISODate } from '../lib/dates'
import { num } from '../lib/format'
import { itemsOf, slotLabel } from '../lib/meals'
import { Button, DateInput, ErrorNote, Field, Loading, Sheet } from './ui'

/** Copies one meal of any day onto `date`: pick the day, see what it had, leave out what you don't want. */
export function CopyMealSheet(props: { date: ISODate; slot: MealSlot | null; onClose: () => void }) {
  const [from, setFrom] = useState(() => addDays(props.date, -1))
  const [skipped, setSkipped] = useState<string[]>([])
  const source = useMeals(from)
  const copy = useCopyMeals()
  const found = (source.data ?? []).filter((e) => e.slot === props.slot)
  const chosen = found.filter((e) => !skipped.includes(e.id))

  // Every opening starts at the day before the one being filled.
  useEffect(() => {
    if (!props.slot) return
    setFrom(addDays(props.date, -1))
    setSkipped([])
    copy.reset()
  }, [props.slot, props.date])

  return (
    <Sheet
      open={!!props.slot}
      onClose={props.onClose}
      title={props.slot ? `Αντιγραφή → ${slotLabel(props.slot)}` : ''}
      footer={
        <Button
          className="w-full"
          disabled={!chosen.length || copy.isPending}
          onClick={() => copy.mutate({ entries: chosen, date: props.date }, { onSuccess: props.onClose })}
        >
          {chosen.length ? `Αντιγραφή · ${num(chosen.reduce((a, e) => a + (e.kcal ?? 0), 0), 0)} kcal` : 'Αντιγραφή'}
        </Button>
      }
    >
      <ErrorNote error={source.error ?? copy.error} />
      <Field label="Από την ημέρα" hint={relativeDayLabel(from)}>
        <DateInput
          value={from}
          onChange={(v) => {
            setFrom(v)
            setSkipped([])
          }}
        />
      </Field>

      {source.isLoading ? (
        <Loading />
      ) : found.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted">Δεν υπάρχει καταχώρηση σε αυτό το γεύμα εκείνη τη μέρα</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {found.map((e, i) => {
            const on = !skipped.includes(e.id)
            const items = itemsOf(e.items)
            return (
              <li key={e.id}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => setSkipped((s) => (on ? [...s, e.id] : s.filter((id) => id !== e.id)))}
                  className={clsx('flex w-full items-center gap-3 rounded-2xl bg-surface-2 px-4 py-3 text-left transition', !on && 'opacity-50')}
                >
                  <span className={clsx('grid size-6 shrink-0 place-items-center rounded-full', on ? 'bg-accent text-white' : 'border border-line')}>
                    {on && <Check size={14} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{e.name || `Καταχώρηση ${i + 1}`}</span>
                    {items.length > 0 && (
                      <span className="block text-xs text-muted">
                        {items.map((it) => `${it.food} ${num(it.amount, 0)}${it.unit === 'piece' ? 'τεμ' : 'g'}`).join(', ')}
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 text-sm font-semibold">{num(e.kcal, 0)} kcal</span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </Sheet>
  )
}
