// Shared by the ΑΠΟΘΗΚΗ and its warning on ΓΕΝΙΚΑ.
import clsx from 'clsx'
import { Check, ShoppingCart } from 'lucide-react'
import { useSaveRow, useShoppingItems } from '../lib/api'
import type { Stock } from '../lib/pantry'

/** Puts a food or pantry item on the shopping list; shows a tick while it is already waiting there.
 *  `labeled` spells the action out instead of showing the icon alone. */
export function ToListButton(props: { stock: Stock; labeled?: boolean }) {
  const { food, name } = props.stock
  const items = useShoppingItems()
  const add = useSaveRow('shopping_items')
  // A pantry item is on the list as plain text, so it is matched by its name.
  const same = (n: string) => n.trim().toLowerCase() === name.trim().toLowerCase()
  const listed = !!items.data?.some((i) => !i.checked && (food ? i.food_id === food.id : !i.food_id && same(i.name)))
  return (
    <button
      type="button"
      aria-label={listed ? 'Είναι στη λίστα αγορών' : 'Στη λίστα αγορών'}
      title={listed ? 'Είναι στη λίστα αγορών' : 'Στη λίστα αγορών'}
      disabled={listed || !items.data || add.isPending}
      onClick={() => add.mutate({ name, food_id: food?.id })}
      className={clsx(
        'shrink-0 rounded-full transition disabled:hover:brightness-100',
        props.labeled
          ? 'flex h-9 items-center gap-1.5 px-3 text-xs font-semibold active:scale-95'
          : 'grid size-9 place-items-center active:scale-90',
        props.labeled && !listed ? 'bg-accent-soft text-accent hover:brightness-110' : 'bg-surface-2 text-muted',
        !props.labeled && !listed && 'hover:bg-line hover:text-text',
      )}
    >
      {listed ? <Check size={16} className="text-good" /> : <ShoppingCart size={16} />}
      {props.labeled && (listed ? 'Στη λίστα' : 'Προσθήκη στη λίστα')}
    </button>
  )
}
