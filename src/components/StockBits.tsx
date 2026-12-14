// Shared by the ΑΠΟΘΗΚΗ and its warning on ΓΕΝΙΚΑ.
import clsx from 'clsx'
import { Check, ShoppingCart } from 'lucide-react'
import { useSaveRow, useShoppingItems } from '../lib/api'
import type { Food } from '../lib/database.types'

/** Puts a food on the shopping list; shows a tick while it is already waiting there.
 *  `labeled` spells the action out instead of showing the icon alone. */
export function ToListButton(props: { food: Food; labeled?: boolean }) {
  const items = useShoppingItems()
  const add = useSaveRow('shopping_items')
  const listed = !!items.data?.some((i) => i.food_id === props.food.id && !i.checked)
  return (
    <button
      type="button"
      aria-label={listed ? 'Είναι στη λίστα αγορών' : 'Στη λίστα αγορών'}
      title={listed ? 'Είναι στη λίστα αγορών' : 'Στη λίστα αγορών'}
      disabled={listed || !items.data || add.isPending}
      onClick={() => add.mutate({ name: props.food.name, food_id: props.food.id })}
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
