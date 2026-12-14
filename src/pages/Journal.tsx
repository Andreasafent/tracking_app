import clsx from 'clsx'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { DayPick } from '../components/DayPick'
import { PageHeader } from '../components/PageHeader'
import { Button, ErrorNote, Sheet } from '../components/ui'
import { useJournal, useSaveJournal } from '../lib/api'
import { eachDay, fmtDay, monthRange, MONTHS, parseISO, today, toISO, type ISODate } from '../lib/dates'
import { useDateParam } from '../lib/useDateParam'
import '../styles/extras.css'

const DAY_NAMES = ['Δε', 'Τρ', 'Τε', 'Πε', 'Πα', 'Σα', 'Κυ']

/** ΗΜΕΡΟΛΟΓΙΟ: free notes, one entry per day, seen as a month with a preview of each day. */
export function Journal() {
  const [date, setDate] = useDateParam()
  const [y, m] = date.split('-').map(Number)
  const range = monthRange(y, m)
  const entries = useJournal(range.from, range.to)
  const byDate = new Map((entries.data ?? []).map((e) => [e.date, e.body]))
  const [editing, setEditing] = useState(false)

  const open = (d: ISODate) => {
    setDate(d)
    setEditing(true)
  }
  const goMonth = (n: number) => setDate(toISO(new Date(y, m - 1 + n, 1)))
  const blanks = (parseISO(range.from).getDay() + 6) % 7

  return (
    <div className="da da-flat">
      <PageHeader
        title={MONTHS[m - 1]}
        sub={`${y} · ${byDate.size} ${byDate.size === 1 ? 'μέρα με σημειώσεις' : 'μέρες με σημειώσεις'}`}
        actions={
          <>
            <DayPick value={date} label="Επιλογή ημέρας" onChange={open} />
            <button type="button" className="da-today" onClick={() => open(today())}>
              Σήμερα
            </button>
            <button type="button" aria-label="Προηγούμενος μήνας" onClick={() => goMonth(-1)}>
              <ChevronLeft size={18} />
            </button>
            <button type="button" aria-label="Επόμενος μήνας" onClick={() => goMonth(1)}>
              <ChevronRight size={18} />
            </button>
          </>
        }
      />

      <ErrorNote error={entries.error} />

      <div className="da-grid">
        <section className="da-card da-full">
          <div className="jr-grid">
            {DAY_NAMES.map((d) => (
              <span key={d} className="jr-dayname">
                {d}
              </span>
            ))}
            {Array.from({ length: blanks }, (_, i) => (
              <span key={`b${i}`} />
            ))}
            {eachDay(range.from, range.to).map((d) => {
              const body = byDate.get(d)
              return (
                <button
                  key={d}
                  type="button"
                  aria-label={fmtDay(d)}
                  className={clsx('jr-cell', body && 'has', d === today() && 'now')}
                  onClick={() => open(d)}
                >
                  <b>{Number(d.slice(8))}</b>
                  {body && <span className="jr-preview">{body}</span>}
                </button>
              )
            })}
          </div>
        </section>

        {/* On phones the squares only hold a dot, so the notes are listed under the calendar. */}
        {byDate.size > 0 && (
          <ul className="jr-list da-full">
            {[...byDate].reverse().map(([d, body]) => (
              <li key={d}>
                <button type="button" className="da-card" onClick={() => open(d)}>
                  <h3>{fmtDay(d)}</h3>
                  <span className="jr-preview">{body}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Only once the month is loaded: editing before that would overwrite the day with a blank text. */}
      {editing && entries.isSuccess && (
        <Editor key={date} date={date} saved={byDate.get(date) ?? ''} onClose={() => setEditing(false)} />
      )}
    </div>
  )
}

function Editor(props: { date: ISODate; saved: string; onClose: () => void }) {
  const save = useSaveJournal()
  const [text, setText] = useState(props.saved)

  // Closing saves too, so a tap outside never loses what was written.
  const done = () => {
    if (save.isPending) return
    if (text.trimEnd() === props.saved) return props.onClose()
    save.mutate({ date: props.date, body: text }, { onSuccess: props.onClose })
  }

  return (
    <Sheet
      open
      onClose={done}
      title={fmtDay(props.date)}
      footer={
        <Button className="w-full" disabled={save.isPending} onClick={done}>
          Αποθήκευση
        </Button>
      }
    >
      <ErrorNote error={save.error} />
      {save.error && (
        <button type="button" className="jr-discard" onClick={props.onClose}>
          Κλείσιμο χωρίς αποθήκευση
        </button>
      )}
      <textarea
        autoFocus
        rows={10}
        value={text}
        placeholder="Γράψε ό,τι θέλεις για τη μέρα…"
        onFocus={(e) => e.target.setSelectionRange(e.target.value.length, e.target.value.length)}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) done()
        }}
        className="jr-text"
      />
    </Sheet>
  )
}
