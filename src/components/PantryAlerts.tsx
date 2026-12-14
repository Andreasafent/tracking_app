import { Package } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { qtyText } from '../lib/pantry'
import { usePantry } from '../lib/usePantry'
import { ToListButton } from './StockBits'
import { ErrorNote } from './ui'

/** Foods with a warning turned on that are at their level, as of now. Renders nothing when there are none. */
export function PantryAlerts() {
  const pantry = usePantry()
  const navigate = useNavigate()
  const [all, setAll] = useState(false)
  if (!pantry.ready) return <ErrorNote error={pantry.error} />

  const low = [...pantry.stock.values()]
    .filter((s) => s.low)
    .sort((a, b) => a.qty - b.qty || a.food.name.localeCompare(b.food.name, 'el'))
  if (!low.length) return null
  const shown = all ? low : low.slice(0, 3)

  return (
    <section className="mb-2.5 rounded-3xl bg-surface p-3">
      <button type="button" onClick={() => navigate('/pantry')} className="flex w-full items-center gap-2 px-1 pb-1 text-left">
        <Package size={18} className="shrink-0 text-warn" />
        <span className="flex-1 text-sm font-semibold">Τελειώνουν στην αποθήκη</span>
        <span className="text-xs text-muted">{low.length}</span>
      </button>
      <ul>
        {shown.map((s) => (
          <li key={s.food.id} className="flex items-center gap-2 py-1 pl-1">
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm">{s.food.name}</div>
              <div className={s.qty <= 0 ? 'text-xs font-semibold text-bad' : 'text-xs font-semibold text-warn'}>
                {s.qty <= 0 ? 'τελείωσε' : `μένουν ${qtyText(s.qty, s.unit)}`}
              </div>
            </div>
            <ToListButton food={s.food} labeled />
          </li>
        ))}
      </ul>
      {low.length > 3 && (
        <button type="button" onClick={() => setAll((v) => !v)} className="mt-1 w-full py-1 text-xs font-semibold text-muted hover:text-text">
          {all ? 'Λιγότερα' : `Εμφάνιση όλων (${low.length})`}
        </button>
      )}
    </section>
  )
}
