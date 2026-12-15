import clsx from 'clsx'
import { Apple, Check, Plus, Search, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import { BoughtSheet } from '../components/BoughtSheet'
import { PageHeader } from '../components/PageHeader'
import { Button, ErrorNote, Sheet, Widget } from '../components/ui'
import { useClearChecked, useDeleteRow, useFoods, usePantryItems, useSaveRow, useShoppingItems, useToggleShopping } from '../lib/api'
import type { Food, PantryItem } from '../lib/database.types'
import { num } from '../lib/format'

const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

export function Shopping() {
  const items = useShoppingItems()
  const add = useSaveRow('shopping_items')
  const toggle = useToggleShopping()
  const del = useDeleteRow('shopping_items')
  const clear = useClearChecked()
  const [text, setText] = useState('')
  const [picking, setPicking] = useState(false)
  const foods = useFoods().data ?? []
  const pantryItems = usePantryItems().data ?? []
  const [bought, setBought] = useState<{ food?: Food; item?: PantryItem } | null>(null)

  const rows = items.data ?? []
  // Ticked items sink to the bottom, otherwise the order they were added in.
  const sorted = [...rows.filter((r) => !r.checked), ...rows.filter((r) => r.checked)]
  const done = rows.filter((r) => r.checked).length

  const inList = new Set(rows.filter((r) => !r.checked && r.food_id).map((r) => r.food_id!))

  /** Adds a food from the database, or exactly what was typed. */
  const submit = (food?: Food) => {
    const name = food?.name ?? text.trim()
    if (!name || add.isPending) return
    add.mutate({ name, food_id: food?.id }, { onSuccess: () => setText('') })
  }

  return (
    <div className="space-y-3">
      <PageHeader
        title="Λίστα αγορών"
        sub={rows.length ? `${num(rows.length - done, 0)} απομένουν · ${done} από ${rows.length} αγορασμένα` : 'η λίστα είναι άδεια'}
      />
    

      <ErrorNote error={items.error ?? add.error ?? toggle.error ?? del.error ?? clear.error} />

      <form
        className="relative flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <NewItemInput value={text} onChange={setText} inList={inList} onPick={submit} />
        <Button type="submit" disabled={!text.trim() || add.isPending} className="ui-btn-sq shrink-0 px-4">
          <Plus size={18} />
        </Button>
        <Button variant="ghost" className="ui-btn-compact shrink-0 px-4" onClick={() => setPicking(true)}>
          <Apple size={18} /> Τρόφιμα
        </Button>
      </form>

      {rows.length > 0 && (
        <Widget title="Είδη">
          <ul className="divide-y divide-line">
            {sorted.map((r) => (
              <li key={r.id} className="anim-fade flex items-center gap-1">
                <button
                  type="button"
                  aria-pressed={r.checked}
                  onClick={() => {
                    toggle.mutate({ id: r.id, checked: !r.checked })
                    // A food just bought: offer to put it in the ΑΠΟΘΗΚΗ.
                    // Things typed by hand that match an item kept only in the ΑΠΟΘΗΚΗ count too.
                    const food = !r.checked ? foods.find((f) => f.id === r.food_id) : undefined
                    const item = !r.checked && !r.food_id ? pantryItems.find((i) => i.name.trim().toLowerCase() === r.name.trim().toLowerCase()) : undefined
                    if (food || item) setBought({ food, item })
                  }}
                  className="ui-row -ml-2 flex min-w-0 flex-1 items-center gap-3 rounded-xl px-2 py-3 text-left transition hover:bg-surface-2"
                >
                  <span
                    className={clsx(
                      'grid size-6 shrink-0 place-items-center rounded-full border-2 transition',
                      r.checked ? 'border-accent bg-accent text-white' : 'border-line',
                    )}
                  >
                    {r.checked && <Check size={14} strokeWidth={3} />}
                  </span>
                  <span className={clsx('min-w-0 flex-1 truncate text-base transition', r.checked && 'text-muted line-through')}>
                    {r.name}
                  </span>
                </button>
                <button
                  type="button"
                  aria-label="Διαγραφή"
                  onClick={() => del.mutate(r.id)}
                  className="grid size-9 shrink-0 place-items-center rounded-full text-muted transition hover:bg-bad/15 hover:text-bad active:scale-90"
                >
                  <X size={16} />
                </button>
              </li>
            ))}
          </ul>
          {done > 0 && (
            <Button variant="ghost" className="mt-3 w-full" disabled={clear.isPending} onClick={() => clear.mutate(undefined)}>
              <Trash2 size={16} /> Καθαρισμός αγορασμένων ({done})
            </Button>
          )}
        </Widget>
      )}

      {bought && <BoughtSheet key={(bought.food ?? bought.item)!.id} {...bought} onClose={() => setBought(null)} />}

      <FoodPickerSheet
        open={picking}
        onClose={() => setPicking(false)}
        inList={inList}
        onPick={(f) => add.mutate({ name: f.name, food_id: f.id })}
        busy={add.isPending}
      />
    </div>
  )
}

/**
 * The "new item" box with matching foods under it: ↑/↓ move, Enter adds the highlighted one, Esc closes
 * the list. The last choice adds the typed text as it is, for things that are not foods.
 */
function NewItemInput(props: {
  value: string
  onChange: (v: string) => void
  inList: Set<string>
  onPick: (food?: Food) => void
}) {
  const foods = useFoods().data ?? []
  const [open, setOpen] = useState(false)
  const [hi, setHi] = useState(0)
  const typed = props.value.trim()
  const q = norm(typed)
  // Names starting with what was typed come first.
  const matches = q
    ? foods
        .filter((f) => norm(f.name).includes(q))
        .sort((a, b) => Number(norm(b.name).startsWith(q)) - Number(norm(a.name).startsWith(q)))
    : []
  const available = matches.filter((f) => !props.inList.has(f.id))
  const already = matches.filter((f) => props.inList.has(f.id))
  // What the arrows walk through; `undefined` stands for "add as typed".
  const choices: (Food | undefined)[] = matches.some((f) => norm(f.name) === q) ? available : [...available, undefined]
  const shown = open && matches.length > 0

  const pick = (food?: Food) => {
    setHi(0)
    props.onPick(food)
  }

  const option = (food: Food | undefined, i: number) => (
    <li key={food?.id ?? 'typed'} id={`new-item-opt-${i}`} role="option" aria-selected={i === hi}>
      <button
        type="button"
        tabIndex={-1}
        // Keeps the focus (and the phone keyboard) in the box.
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => pick(food)}
        onMouseMove={() => hi !== i && setHi(i)}
        className={clsx('ui-opt flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left', i === hi && 'on bg-surface-2')}
      >
        <span className="min-w-0 flex-1 truncate text-sm font-semibold">{food ? food.name : `Προσθήκη «${typed}»`}</span>
        <Plus size={16} className="shrink-0 text-muted" />
        <kbd className="ui-opt-hint">↵</kbd>
      </button>
    </li>
  )

  return (
    <div className="min-w-0 flex-1">
      <input
        value={props.value}
        onChange={(e) => {
          props.onChange(e.target.value)
          setOpen(true)
          setHi(0)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (!shown) return
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault()
            if (!choices.length) return
            const next = (hi + (e.key === 'ArrowDown' ? 1 : -1) + choices.length) % choices.length
            setHi(next)
            document.getElementById(`new-item-opt-${next}`)?.scrollIntoView({ block: 'nearest' })
          } else if (e.key === 'Enter') {
            e.preventDefault()
            if (hi < choices.length) pick(choices[hi])
          } else if (e.key === 'Escape') {
            e.preventDefault()
            setOpen(false)
          }
        }}
        role="combobox"
        aria-expanded={shown}
        aria-controls="new-item-options"
        autoComplete="off"
        placeholder="Νέο είδος…"
        enterKeyHint="done"
        className="ui-search h-11 w-full rounded-2xl bg-surface px-4 text-base outline-none focus:ring-2 focus:ring-accent"
      />
      {shown && (
        <div className="anim-fade absolute inset-x-0 top-full z-20 mt-2 max-h-72 overflow-y-auto rounded-3xl border border-line bg-surface p-2 shadow-xl">
          <ul id="new-item-options" role="listbox" className="ui-opts">
            {choices.map(option)}
            {already.map((f) => (
              <li key={f.id} className="flex items-center gap-3 px-4 py-2 text-sm text-muted">
                <span className="min-w-0 flex-1 truncate">{f.name}</span>
                <span className="text-xs">ήδη στη λίστα</span>
                <Check size={16} className="text-good" />
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

/** Foods to add to the list. Stays open for several picks; ↑/↓ and Enter work like in the expense picker. */
function FoodPickerSheet(props: { open: boolean; onClose: () => void; inList: Set<string>; onPick: (f: Food) => void; busy: boolean }) {
  const foods = useFoods().data ?? []
  const [q, setQ] = useState('')
  const [hi, setHi] = useState(0)
  const list = foods.filter((f) => norm(f.name).includes(norm(q)))

  const pick = (f: Food) => {
    if (props.inList.has(f.id) || props.busy) return
    props.onPick(f)
  }

  return (
    <Sheet open={props.open} onClose={props.onClose} title="Από τα τρόφιμα">
      <div className="relative">
        <Search size={16} className="absolute top-3.5 left-3 text-muted" />
        <input
          autoFocus
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setHi(0)
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault()
              if (list.length) setHi((i) => (i + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length)
            } else if (e.key === 'Enter' && list[hi]) {
              e.preventDefault()
              pick(list[hi])
            }
          }}
          placeholder="Αναζήτηση…"
          className="ui-search h-11 w-full rounded-2xl bg-surface-2 pr-3 pl-9 text-base outline-none focus:ring-2 focus:ring-accent"
        />
      </div>
      <ul className="ui-opts mt-2 divide-y divide-line">
        {list.map((f, i) => {
          const added = props.inList.has(f.id)
          return (
            <li key={f.id}>
              <button
                type="button"
                ref={i === hi ? (el) => el?.scrollIntoView({ block: 'nearest' }) : undefined}
                disabled={added}
                onClick={() => pick(f)}
                onMouseMove={() => hi !== i && setHi(i)}
                className={clsx(
                  'ui-opt -mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-xl px-2 py-2.5 text-left transition hover:bg-surface-2',
                  i === hi && 'on bg-surface-2',
                )}
              >
                <span className={clsx('min-w-0 flex-1 truncate text-sm font-semibold', added && 'text-muted')}>{f.name}</span>
                {added ? <Check size={16} className="text-good" /> : <Plus size={16} className="text-muted" />}
                {!added && <kbd className="ui-opt-hint">↵</kbd>}
              </button>
            </li>
          )
        })}
      </ul>
    </Sheet>
  )
}
