import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useDeleteRow, useExpenseCategories, useSaveRow } from '../lib/api'
import type { PlannedPayment } from '../lib/database.types'
import { addDays, today } from '../lib/dates'
import { Button, DateInput, ErrorNote, Field, NumberInput, Select, Sheet, TextInput } from './ui'

/** Schedules a one-off future payment, or edits one. Mounted only while open. */
export function PlanSheet(props: { plan?: PlannedPayment; onClose: () => void }) {
  const p = props.plan
  const categories = useExpenseCategories().data ?? []
  const save = useSaveRow('planned_payments')
  const del = useDeleteRow('planned_payments')
  const [name, setName] = useState(p?.name ?? '')
  const [date, setDate] = useState(p?.due_date ?? addDays(today(), 7))
  const [amount, setAmount] = useState<number | null>(p?.amount ?? null)
  const [catId, setCatId] = useState(p?.category_id ?? '')
  const [confirmDelete, setConfirmDelete] = useState(false)

  return (
    <Sheet
      open
      onClose={props.onClose}
      title={p ? 'Προγραμματισμένη πληρωμή' : 'Προγραμματισμός'}
      footer={
        <div className="flex gap-2">
          {p && (
            <Button
              variant="danger"
              disabled={del.isPending}
              onClick={() => (confirmDelete ? del.mutate(p.id, { onSuccess: props.onClose }) : setConfirmDelete(true))}
            >
              {confirmDelete ? 'Διαγραφή;' : <Trash2 size={16} />}
            </Button>
          )}
          <Button
            className="flex-1"
            disabled={!name.trim() || !date || save.isPending}
            onClick={() =>
              save.mutate(
                { id: p?.id, name: name.trim(), due_date: date, amount, category_id: catId || null },
                { onSuccess: props.onClose },
              )
            }
          >
            Αποθήκευση
          </Button>
        </div>
      }
    >
      <ErrorNote error={save.error ?? del.error} />
      <TextInput value={name} onChange={setName} placeholder="Τι θα πληρώσεις;" />
      <Field label="Ημερομηνία πληρωμής" hint="Ειδοποίηση 2 μέρες πριν">
        <DateInput value={date} onChange={setDate} />
      </Field>
      <Field label="Ποσό" hint="Προαιρετικό">
        <NumberInput value={amount} onChange={setAmount} unit="€" />
      </Field>
      <Field label="Κατηγορία">
        <Select
          value={catId}
          onChange={setCatId}
          options={[{ value: '', label: 'Άλλα έξοδα' }, ...categories.map((c) => ({ value: c.id, label: c.name }))]}
        />
      </Field>
    </Sheet>
  )
}
