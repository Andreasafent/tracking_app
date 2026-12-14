import clsx from 'clsx'
import { Plus, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { PageHeader } from '../components/PageHeader'
import { Button, ErrorNote, Field, NumberInput, Sheet, TextInput, YesNo } from '../components/ui'
import { useDeleteRow, useSaveRow, useShoeRuns, useShoes } from '../lib/api'
import type { Shoe } from '../lib/database.types'
import { fmtDayDMY } from '../lib/dates'
import { num } from '../lib/format'
import '../styles/extras.css'

const DEFAULT_LIMIT = 700

/** Running shoes and the distance on each: what they had when added plus every run logged with them. */
export function Shoes() {
  const shoes = useShoes()
  const runs = useShoeRuns()
  const list = shoes.data ?? []
  const [editing, setEditing] = useState<Partial<Shoe> | null>(null)

  return (
    <div className="da da-flat">
      <PageHeader
        title="Παπούτσια"
        sub="Τα χιλιόμετρα κάθε ζευγαριού"
        actions={
          <button type="button" className="da-pillbtn" onClick={() => setEditing({ start_km: 0, limit_km: DEFAULT_LIMIT })}>
            <Plus size={16} /> Ζευγάρι
          </button>
        }
      />

      <ErrorNote error={shoes.error ?? runs.error} />

      <div className="da-grid">
        {shoes.isSuccess && !list.length && <p className="da-empty da-full">Δεν έχεις προσθέσει παπούτσια ακόμα.</p>}
        {list.map((s) => {
          const mine = (runs.data ?? []).filter((w) => w.shoe_id === s.id)
          const ran = mine.reduce((a, w) => a + (w.distance ?? 0), 0)
          const total = s.start_km + ran
          const used = s.limit_km ? total / s.limit_km : 0
          return (
            <section key={s.id} className={clsx('da-card da-full', s.retired && 'sh-retired')}>
              <div className="sh-head">
                <h3>{s.name}</h3>
                <button type="button" className="sh-edit" onClick={() => setEditing(s)}>
                  Επεξεργασία
                </button>
              </div>
              <div className="da-num sh-total">
                {num(total, 1)}
                <small>km</small>
              </div>
              {s.limit_km != null && (
                <>
                  <div className="da-bar" style={{ color: used >= 1 ? '#c9544a' : used >= 0.85 ? '#e0b64d' : '#2e8b5e' }}>
                    <i style={{ width: `${Math.min(used, 1) * 100}%` }} />
                  </div>
                  <div className="da-dim sh-left">
                    {total < s.limit_km
                      ? `απομένουν ${num(s.limit_km - total, 0)} από ${num(s.limit_km, 0)} km`
                      : `πάνω από το όριο των ${num(s.limit_km, 0)} km`}
                  </div>
                </>
              )}
              <div className="da-dim sh-left">
                {s.retired && 'Αποσυρμένα · '}
                {mine.length} {mine.length === 1 ? 'τρέξιμο' : 'τρεξίματα'} ({num(ran, 1)} km) · από πριν {num(s.start_km, 1)} km
              </div>
              {mine.length > 0 && (
                <ul className="sh-runs">
                  {mine.slice(0, 5).map((w) => (
                    <li key={w.id}>
                      <span>{fmtDayDMY(w.date)}</span>
                      <b>{num(w.distance, 2)} km</b>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )
        })}
      </div>

      <ShoeSheet shoe={editing} onClose={() => setEditing(null)} />
    </div>
  )
}

function ShoeSheet(props: { shoe: Partial<Shoe> | null; onClose: () => void }) {
  const save = useSaveRow('shoes')
  const del = useDeleteRow('shoes')
  const [s, setS] = useState<Partial<Shoe>>({})
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (props.shoe) setS(props.shoe)
    setArmed(false)
  }, [props.shoe])

  return (
    <Sheet
      open={!!props.shoe}
      onClose={props.onClose}
      title={s.id ? 'Επεξεργασία' : 'Νέο ζευγάρι'}
      footer={
        <div className="flex gap-2">
          {s.id && (
            // Two taps: the first arms the button, the second deletes.
            <Button variant="danger" onClick={() => (armed ? del.mutate(s.id!, { onSuccess: props.onClose }) : setArmed(true))}>
              {armed ? 'Διαγραφή;' : <Trash2 size={16} />}
            </Button>
          )}
          <Button
            className="flex-1"
            disabled={!s.name?.trim() || save.isPending}
            onClick={() =>
              save.mutate(
                {
                  id: s.id,
                  name: s.name!.trim(),
                  start_km: s.start_km ?? 0,
                  limit_km: s.limit_km || null,
                  retired: s.retired ?? false,
                },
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
      <TextInput value={s.name ?? ''} onChange={(name) => setS((x) => ({ ...x, name }))} placeholder="Όνομα (π.χ. Saucony Guide 19)" />
      <Field label="Χιλιόμετρα από πριν" hint="Όσα είχαν πριν αρχίσουν να καταγράφονται">
        <NumberInput value={s.start_km} onChange={(v) => setS((x) => ({ ...x, start_km: v ?? 0 }))} unit="km" />
      </Field>
      <Field label="Όριο αντικατάστασης" hint="Κενό = χωρίς όριο">
        <NumberInput value={s.limit_km} onChange={(v) => setS((x) => ({ ...x, limit_km: v }))} unit="km" />
      </Field>
      <Field label="Αποσυρμένα">
        <YesNo value={s.retired ?? false} onChange={(v) => setS((x) => ({ ...x, retired: v ?? false }))} />
      </Field>
    </Sheet>
  )
}
