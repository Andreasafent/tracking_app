import clsx from 'clsx'
import { Bell, Minus, Plus, Search, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { PageHeader } from '../components/PageHeader'
import { PantryItemSheet } from '../components/PantryItemSheet'
import { ToListButton } from '../components/StockBits'
import { Button, ErrorNote, Field, Loading, NumberInput, Segmented, Sheet, Widget, YesNo } from '../components/ui'
import { useSaveRow } from '../lib/api'
import type { Food, PantryItem } from '../lib/database.types'
import { fmtShort } from '../lib/dates'
import { num } from '../lib/format'
import { AHEAD_DAYS, qtyText, stockUnit, unitText, type Batch, type Stock } from '../lib/pantry'
import { usePantry } from '../lib/usePantry'

const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

/** Finished, running low, or not enough for what is written ahead. */
const wanting = (s: Stock) => s.qty <= 0 || s.low || s.needed > s.qty
/** Finished or at its warning level. */
const ending = (s: Stock) => s.qty <= 0 || s.low

/** Needs attention first; the rest, counted or not, follow by name. */
const urgency = (s: Stock | undefined) => (!s ? 2 : wanting(s) ? 0 : s.check ? 1 : 2)

/** A food from the foods table, or an item that lives only here. */
type Row = { id: string; name: string; food: Food | null; item: PantryItem | null; stock: Stock | undefined }
type Filter = 'all' | 'have' | 'low'

export function Pantry() {
  const pantry = usePantry()
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  // A food's or an item's id; 'new' is a new item.
  const [editing, setEditing] = useState<string | null>(null)

  if (!pantry.ready) return pantry.error ? <ErrorNote error={pantry.error} /> : <Loading />

  const rows: Row[] = [
    ...pantry.foods.map((f) => ({ id: f.id, name: f.name, food: f, item: null, stock: pantry.stock.get(f.id) })),
    ...pantry.items.map((i) => ({ id: i.id, name: i.name, food: null, item: i, stock: pantry.stock.get(i.id) })),
  ]
  // Without a count they are only in "Όλα".
  const shown = (r: Row) => filter === 'all' || (!!r.stock && (filter === 'have' ? r.stock.qty > 0 : ending(r.stock)))
  const list = rows
    .filter((r) => norm(r.name).includes(norm(q)) && shown(r))
    .sort((a, b) => urgency(a.stock) - urgency(b.stock) || a.name.localeCompare(b.name, 'el'))
  const low = [...pantry.stock.values()].filter(ending).length
  const food = pantry.foods.find((f) => f.id === editing) ?? null
  const item = pantry.items.find((i) => i.id === editing) ?? null

  return (
    <div className="space-y-3">
      <PageHeader
        title="Αποθήκη"
        sub={`${num(pantry.stock.size, 0)} με καταμέτρηση${low ? ` · ${num(low, 0)} τελειώνουν` : ''}`}
        actions={
          <button type="button" className="da-pillbtn" onClick={() => setEditing('new')}>
            <Plus size={16} /> Νέο είδος
          </button>
        }
      />
      <ErrorNote error={pantry.error} />

      <div className="relative">
        <Search size={16} className="absolute top-3.5 left-3 text-muted" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Αναζήτηση…"
          className="ui-search h-11 w-full rounded-2xl bg-surface pr-3 pl-9 text-base outline-none focus:ring-2 focus:ring-accent"
        />
      </div>

      <Segmented
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'all', label: 'Όλα' },
          { value: 'have', label: 'Με απόθεμα' },
          { value: 'low', label: 'Τελειώνουν' },
        ]}
      />

      {pantry.batches.length > 0 && <ReadyMeals batches={pantry.batches} />}

      <Widget title={`${num(list.length, 0)} ${list.length === 1 ? 'είδος' : 'είδη'}`}>
        {list.length === 0 && (
          <div className="py-4 text-center text-sm text-muted">{filter === 'all' ? 'Δεν βρέθηκε.' : 'Κανένα είδος σε αυτό το φίλτρο.'}</div>
        )}
        <ul className="divide-y divide-line">
          {list.map((r) => (
            <PantryRow key={r.id} row={r} onOpen={() => setEditing(r.id)} />
          ))}
        </ul>
      </Widget>

      {food && <StockSheet key={food.id} food={food} stock={pantry.stock.get(food.id)} onClose={() => setEditing(null)} />}
      {item && <PantryItemSheet key={item.id} item={item} stock={pantry.stock.get(item.id)} onClose={() => setEditing(null)} />}
      {editing === 'new' && <PantryItemSheet key="new" item={null} stock={undefined} onClose={() => setEditing(null)} />}
    </div>
  )
}

function PantryRow(props: { row: Row; onOpen: () => void }) {
  const { row, stock: s } = { row: props.row, stock: props.row.stock }
  const short = !!s && s.needed > s.qty
  const warns = (row.food ? row.food.stock_min : row.item?.stock_min) != null
  return (
    <li className="flex items-center gap-2">
      <button
        type="button"
        onClick={props.onOpen}
        className="ui-row -ml-2 flex min-w-0 flex-1 items-center gap-3 rounded-xl px-2 py-3 text-left transition hover:bg-surface-2"
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-sm font-semibold">{row.name}</span>
            {warns && <Bell size={12} aria-label="Με ειδοποίηση" className="shrink-0 text-muted" />}
          </div>
          <div className="text-xs text-muted">
            {!s ? (
              'χωρίς καταμέτρηση'
            ) : (
              <>
                {s.qty <= 0 ? <b className="text-bad">τελείωσε</b> : s.low && <b className="text-warn">τελειώνει</b>}
                {(s.qty <= 0 || s.low) && s.needed > 0 && ' · '}
                {s.needed > 0 && (
                  <span className={clsx(short && 'font-semibold text-bad')}>
                    χρειάζονται {qtyText(s.needed, s.unit)} σε {AHEAD_DAYS} μέρες
                  </span>
                )}
                {s.check && <span className="block text-warn">έλεγξε το απόθεμα</span>}
              </>
            )}
          </div>
        </div>
        {s ? (
          <div className={clsx('text-right text-base font-bold', (short || s.qty <= 0) && 'text-bad')}>
            {qtyText(s.qty, s.unit)}
          </div>
        ) : (
          <Plus size={16} className="shrink-0 text-muted" />
        )}
      </button>
      {s && wanting(s) && <ToListButton stock={s} />}
    </li>
  )
}

/** Servings cooked and not eaten yet; corrected by hand when one is given away or thrown out. */
function ReadyMeals(props: { batches: Batch[] }) {
  const save = useSaveRow('cooked_counts')
  const set = (b: Batch, portions: number) =>
    save.mutate({ batch_key: b.key, portions: Math.max(0, portions), at: new Date().toISOString() })
  const btn = 'grid size-9 shrink-0 place-items-center rounded-full bg-surface-2 text-muted transition hover:bg-line hover:text-text active:scale-90 disabled:opacity-40'
  return (
    <Widget title="Έτοιμα γεύματα">
      <ErrorNote error={save.error} />
      <ul className="divide-y divide-line">
        {props.batches.map((b) => (
          <li key={b.key} className="flex items-center gap-2 py-2">
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold">{b.name}</div>
              <div className="text-xs text-muted">
                {num(b.portions, 1)} {b.portions === 1 ? 'μερίδα' : 'μερίδες'} · από {fmtShort(b.cookedOn)}
              </div>
            </div>
            <button type="button" aria-label="Μία μερίδα λιγότερη" className={btn} disabled={save.isPending} onClick={() => set(b, b.portions - 1)}>
              <Minus size={16} />
            </button>
            <button type="button" aria-label="Μία μερίδα ακόμα" className={btn} disabled={save.isPending} onClick={() => set(b, b.portions + 1)}>
              <Plus size={16} />
            </button>
            <button type="button" aria-label="Δεν έμεινε τίποτα" className={btn} disabled={save.isPending} onClick={() => set(b, 0)}>
              <Trash2 size={16} />
            </button>
          </li>
        ))}
      </ul>
    </Widget>
  )
}

type Kind = 'count' | 'add' | 'use'

function StockSheet(props: { food: Food; stock: Stock | undefined; onClose: () => void }) {
  const { food, stock } = props
  const unit = stockUnit(food)
  const move = useSaveRow('stock_moves')
  const saveFood = useSaveRow('foods')
  const [kind, setKind] = useState<Kind>('count')
  const [amount, setAmount] = useState<number | null>(null)
  const [alert, setAlert] = useState(food.stock_min != null)
  const [level, setLevel] = useState(food.stock_min ?? 0)

  const valid = amount != null && amount >= 0 && (kind === 'count' || amount > 0)
  // Stored as the level alone: empty means no warning.
  const min = alert ? level : null
  const minChanged = min !== food.stock_min
  const busy = move.isPending || saveFood.isPending
  const update = (v: Partial<Food>, done?: () => void) =>
    saveFood.mutate({ id: food.id, name: food.name, kcal: food.kcal, ...v }, { onSuccess: done })

  const submit = () => {
    if (busy) return
    const finish = () =>
      valid
        ? move.mutate({ food_id: food.id, kind, amount, unit, at: new Date().toISOString() }, { onSuccess: props.onClose })
        : props.onClose()
    if (minChanged) update({ stock_min: min }, finish)
    else finish()
  }

  return (
    <Sheet
      open
      onClose={props.onClose}
      title={food.name}
      footer={
        <Button className="w-full" disabled={busy || (!valid && !minChanged)} onClick={submit}>
          Αποθήκευση
        </Button>
      }
    >
      <ErrorNote error={move.error ?? saveFood.error} />
      {stock ? (
        <>
          <div className="mb-3 text-center">
            <div className="text-xs text-muted">τώρα έχεις</div>
            <div className="text-3xl font-bold">{qtyText(stock.qty, stock.unit)}</div>
          </div>
          <Segmented
            value={kind}
            onChange={setKind}
            options={[
              { value: 'count', label: 'Έχω' },
              { value: 'add', label: 'Πρόσθεσα' },
              { value: 'use', label: 'Κατανάλωσα' },
            ]}
          />
        </>
      ) : (
        <p className="text-sm text-muted">Γράψε πόσο έχεις τώρα για να αρχίσει η καταμέτρηση.</p>
      )}
      <Field label={kind === 'count' ? 'Έχω' : kind === 'add' ? 'Πρόσθεσα' : 'Κατανάλωσα'}>
        <NumberInput value={amount} onChange={setAmount} unit={unitText(unit)} autoFocus onEnter={submit} />
      </Field>
      <Field label="Ειδοποίηση" hint="Στην αρχική, όταν τελειώνει">
        <YesNo value={alert} onChange={(v) => v != null && setAlert(v)} />
      </Field>
      {alert && (
        <Field label="Όταν μένουν" hint="Τόσα ή λιγότερα. 0: μόνο όταν τελειώσει">
          <NumberInput value={level} onChange={(v) => setLevel(v ?? 0)} unit={unitText(unit)} onEnter={submit} />
        </Field>
      )}
      {food.unit !== 'piece' && (
        <Field label="Στην αποθήκη με τεμάχια" hint="Κάθε γεύμα αφαιρεί 1, όσα γραμμάρια κι αν γράφει. Η αλλαγή ζητάει νέα καταμέτρηση">
          <YesNo
            value={food.stock_pieces}
            onChange={(v) => {
              // The old warning level was in the other unit.
              if (v != null && !busy) update({ stock_pieces: v, stock_min: null }, () => {
                  setAmount(null)
                  setAlert(false)
                  setLevel(0)
                })
            }}
          />
        </Field>
      )}
    </Sheet>
  )
}
