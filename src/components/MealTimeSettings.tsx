import { useAppSettings, useSaveAppSettings } from '../lib/api'
import { slotLabel, SLOTS } from '../lib/meals'
import { mealTimesOf } from '../lib/pantry'
import { ErrorNote, Field, Widget } from './ui'

/** When each meal counts as eaten, and so leaves the ΑΠΟΘΗΚΗ. */
export function MealTimeSettings() {
  const settings = useAppSettings()
  const save = useSaveAppSettings()
  const times = mealTimesOf({ ...settings.data, ...(save.isPending ? save.variables : null) })

  return (
    <Widget title="Ώρες γευμάτων (αποθήκη)">
      <ErrorNote error={settings.error ?? save.error} />
      {SLOTS.map((s) => (
        <Field key={s.value} label={slotLabel(s.value)}>
          <input
            type="time"
            // Saved when the field is left, so typing the digits doesn't save half a time.
            key={times[s.value]}
            defaultValue={times[s.value]}
            disabled={settings.data === undefined}
            onBlur={(e) => {
              const v = e.target.value
              if (v && v !== times[s.value]) save.mutate({ [`${s.value}_time`]: v })
            }}
            className="ui-text h-10 rounded-xl bg-surface-2 px-3 text-sm font-semibold outline-none focus:ring-2 focus:ring-accent"
          />
        </Field>
      ))}
      <p className="mt-2 text-xs text-muted">Τα υλικά ενός γεύματος αφαιρούνται από την αποθήκη μόλις περάσει η ώρα του.</p>
    </Widget>
  )
}
