import { useState } from 'react'
import { useSaveRow } from '../lib/api'
import type { Food, PantryItem } from '../lib/database.types'
import { stockUnit, unitText } from '../lib/pantry'
import { Button, ErrorNote, Field, NumberInput, Sheet } from './ui'

/** Asked when a food or pantry item is ticked off the shopping list: how much goes into the ΑΠΟΘΗΚΗ. */
export function BoughtSheet(props: { food?: Food; item?: PantryItem; onClose: () => void }) {
  const { food, item } = props
  const move = useSaveRow('stock_moves')
  const [amount, setAmount] = useState<number | null>(null)
  const unit = food ? stockUnit(food) : item!.unit
  const valid = amount != null && amount > 0
  const submit = () => {
    if (!valid || move.isPending) return
    move.mutate(
      { food_id: food?.id, item_id: item?.id, kind: 'add', amount, unit, at: new Date().toISOString() },
      { onSuccess: props.onClose },
    )
  }

  return (
    <Sheet
      open
      onClose={props.onClose}
      title={(food ?? item!).name}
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
        <NumberInput value={amount} onChange={setAmount} unit={unitText(unit)} autoFocus onEnter={submit} />
      </Field>
    </Sheet>
  )
}
