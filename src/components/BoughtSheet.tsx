import { useState } from 'react'
import { useSaveRow } from '../lib/api'
import type { Food } from '../lib/database.types'
import { stockUnit } from '../lib/pantry'
import { Button, ErrorNote, Field, NumberInput, Sheet } from './ui'

/** Asked when a food is ticked off the shopping list: how much goes into the ΑΠΟΘΗΚΗ. */
export function BoughtSheet(props: { food: Food; onClose: () => void }) {
  const move = useSaveRow('stock_moves')
  const [amount, setAmount] = useState<number | null>(null)
  const unit = stockUnit(props.food)
  const valid = amount != null && amount > 0
  const submit = () => {
    if (!valid || move.isPending) return
    move.mutate(
      { food_id: props.food.id, kind: 'add', amount, unit, at: new Date().toISOString() },
      { onSuccess: props.onClose },
    )
  }

  return (
    <Sheet
      open
      onClose={props.onClose}
      title={props.food.name}
      footer={
        <div className="flex gap-2">
          <Button variant="ghost" onClick={props.onClose}>
            Παράλειψη
          </Button>
          <Button className="flex-1" disabled={!valid || move.isPending} onClick={submit}>
            Στην αποθήκη
          </Button>
        </div>
      }
    >
      <ErrorNote error={move.error} />
      <Field label="Πόσο πήρες;">
        <NumberInput value={amount} onChange={setAmount} unit={unit === 'piece' ? 'τεμ' : 'g'} autoFocus onEnter={submit} />
      </Field>
    </Sheet>
  )
}
