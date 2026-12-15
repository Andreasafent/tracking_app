import clsx from 'clsx'
import { Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useDeletePantryItem, useSavePantryItem, useSaveRow } from '../lib/api'
import type { PantryItem } from '../lib/database.types'
import { qtyText, type Stock } from '../lib/pantry'
import { Button, ErrorNote, Field, NumberInput, Segmented, Sheet, TextInput, YesNo } from './ui'

const UNITS = ['τεμ', 'ρολά', 'πακέτα', 'φιάλες', 'ml', 'kg']
type Kind = 'count' | 'add' | 'use'

/** An item kept only in the ΑΠΟΘΗΚΗ (bathroom, cleaning...): its name and unit are typed, meals never touch it.
 *  `item` is null for a new one. */
export function PantryItemSheet(props: { item: PantryItem | null; stock: Stock | undefined; onClose: () => void }) {
  const { item, stock } = props
  const saveItem = useSavePantryItem()
  const move = useSaveRow('stock_moves')
  const del = useDeletePantryItem()
  const [name, setName] = useState(item?.name ?? '')
  const [unit, setUnit] = useState(item?.unit ?? 'τεμ')
  const [kind, setKind] = useState<Kind>('count')
  const [amount, setAmount] = useState<number | null>(null)
  const [alert, setAlert] = useState(item?.stock_min != null)
  const [level, setLevel] = useState(item?.stock_min ?? 0)
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (!armed) return
    const t = setTimeout(() => setArmed(false), 3000)
    return () => clearTimeout(t)
  }, [armed])

  const unitNow = unit.trim()
  // The old counts are in the old unit and stop counting, so the new unit starts from a count.
  const unitChanged = !!item && unitNow !== item.unit
  const effKind: Kind = unitChanged || !stock ? 'count' : kind
  const min = alert ? level : null
  const named = !!name.trim() && !!unitNow
  const itemChanged = !item || name.trim() !== item.name || unitChanged || min !== item.stock_min
  const hasMove = amount != null && (effKind === 'count' || amount > 0)
  const busy = saveItem.isPending || move.isPending || del.isPending

  const submit = () => {
    if (busy || !named || (!itemChanged && !hasMove)) return
    const afterItem = (id: string) =>
      hasMove
        ? move.mutate({ item_id: id, kind: effKind, amount: amount!, unit: unitNow, at: new Date().toISOString() }, { onSuccess: props.onClose })
        : props.onClose()
    if (itemChanged) {
      saveItem.mutate(
        { id: item?.id, name: name.trim(), unit: unitNow, stock_min: min },
        { onSuccess: (row) => afterItem((row as PantryItem).id) },
      )
    } else afterItem(item.id)
  }
  const label = effKind === 'count' ? 'Έχω' : effKind === 'add' ? 'Πρόσθεσα' : 'Κατανάλωσα'

  return (
    <Sheet
      open
      onClose={props.onClose}
      title={item ? item.name : 'Νέο είδος'}
      footer={
        <div className="flex gap-2">
          {item && (
            // Two taps: the first arms the button, the second deletes the item and its counts.
            <Button variant="danger" disabled={busy} onClick={() => (armed ? del.mutate(item.id, { onSuccess: props.onClose }) : setArmed(true))}>
              {armed ? 'Διαγραφή;' : <Trash2 size={16} />}
            </Button>
          )}
          <Button className="flex-1" disabled={busy || !named || (!itemChanged && !hasMove)} onClick={submit}>
            Αποθήκευση
          </Button>
        </div>
      }
    >
      <ErrorNote error={saveItem.error ?? move.error ?? del.error} />
      {stock && !unitChanged && (
        <div className="mb-3 text-center">
          <div className="text-xs text-muted">τώρα έχεις</div>
          <div className="text-3xl font-bold">{qtyText(stock.qty, stock.unit)}</div>
        </div>
      )}
      <TextInput value={name} onChange={setName} placeholder="Όνομα (π.χ. Οδοντόκρεμα)" />
      <Field label="Μονάδα" hint={unitChanged ? 'Η αλλαγή ζητάει νέα καταμέτρηση' : undefined}>
        <input
          value={unit}
          onChange={(e) => setUnit(e.target.value)}
          aria-label="Μονάδα"
          className="ui-text h-10 w-28 rounded-xl bg-surface-2 px-3 text-right text-base font-semibold outline-none focus:ring-2 focus:ring-accent"
        />
      </Field>
      <div className="mt-3 mb-3 flex flex-wrap gap-2">
        {UNITS.map((u) => (
          <button
            key={u}
            type="button"
            onClick={() => setUnit(u)}
            className={clsx(
              'h-8 rounded-full px-3 text-xs font-semibold transition',
              unitNow === u ? 'bg-accent text-white' : 'bg-surface-2 text-muted hover:bg-line hover:text-text',
            )}
          >
            {u}
          </button>
        ))}
      </div>

      {stock && !unitChanged && (
        <Segmented
          value={kind}
          onChange={setKind}
          options={[
            { value: 'count', label: 'Έχω' },
            { value: 'add', label: 'Πρόσθεσα' },
            { value: 'use', label: 'Κατανάλωσα' },
          ]}
        />
      )}
      <Field label={label} hint={!item ? 'Προαιρετικά: χωρίς αριθμό μπαίνει στη λίστα χωρίς καταμέτρηση' : undefined}>
        <NumberInput value={amount} onChange={setAmount} unit={unitNow} autoFocus={!!item} onEnter={submit} />
      </Field>
      <Field label="Ειδοποίηση" hint="Στην αρχική, όταν τελειώνει">
        <YesNo value={alert} onChange={(v) => v != null && setAlert(v)} />
      </Field>
      {alert && (
        <Field label="Όταν μένουν" hint="Τόσα ή λιγότερα. 0: μόνο όταν τελειώσει">
          <NumberInput value={level} onChange={(v) => setLevel(v ?? 0)} unit={unitNow} onEnter={submit} />
        </Field>
      )}
    </Sheet>
  )
}
