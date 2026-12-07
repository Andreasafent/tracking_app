import clsx from 'clsx'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { MONTHS, MONTHS_SHORT, addDays, eachDay, fmtDMY, parseISO, statsWeek, toISO, today, type ISODate } from '../lib/dates'
import '../styles/calendar.css'

/** Monday-first by default; in week mode the rows are the Thursday→Wednesday stats weeks. */
const DAY_NAMES = ['Κυ', 'Δε', 'Τρ', 'Τε', 'Πε', 'Πα', 'Σα'] // indexed like Date.getDay()

const monthStart = (d: ISODate): ISODate => `${d.slice(0, 7)}-01`

/** The same day of another month, clamped to its length (31/01 + 1 month → 28/02). */
function shiftMonth(d: ISODate, n: number): ISODate {
  const x = parseISO(d)
  const last = new Date(x.getFullYear(), x.getMonth() + n + 1, 0).getDate()
  return toISO(new Date(x.getFullYear(), x.getMonth() + n, Math.min(x.getDate(), last)))
}

export function CalendarDialog(props: {
  value: ISODate | null | undefined
  title: string
  /** Highlight and pick whole stats weeks instead of single days. */
  week?: boolean
  onPick: (v: ISODate) => void
  onClose: () => void
}) {
  const now = today()
  // The day that has the keyboard focus; the month on screen is always its month.
  const [cursor, setCursor] = useState<ISODate>(props.value || now)
  const [months, setMonths] = useState(false)
  const panel = useRef<HTMLDivElement>(null)
  const wantFocus = useRef(true)
  const close = useRef(props.onClose)
  close.current = props.onClose

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    // Capture phase on window, so Escape closes only the calendar and not the sheet under it.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      close.current()
    }
    window.addEventListener('keydown', onKey, true)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      document.body.style.overflow = overflow
      opener?.focus({ preventScroll: true })
    }
  }, [])

  useEffect(() => {
    if (!wantFocus.current) return
    wantFocus.current = false
    panel.current?.querySelector<HTMLElement>('[data-cursor]')?.focus({ preventScroll: true })
  }, [cursor, months])

  const year = parseISO(cursor).getFullYear()
  const month = parseISO(cursor).getMonth()
  const weekStart = props.week ? 4 : 1
  const first = monthStart(cursor)
  const start = addDays(first, -((parseISO(first).getDay() - weekStart + 7) % 7))
  const days = eachDay(start, addDays(start, 41))
  const chosen = props.week && props.value ? statsWeek(props.value) : null

  const move = (d: ISODate) => {
    wantFocus.current = true
    setCursor(d)
  }

  const onArrows = (e: React.KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]
    if (!step) return
    e.preventDefault()
    move(addDays(cursor, step))
  }

  return createPortal(
    <div data-no-swipe className="cal" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
      <div className="cal-backdrop anim-fade" onClick={props.onClose} />
      <div ref={panel} role="dialog" aria-modal="true" aria-label={props.title} className="cal-panel anim-sheet">
        <div className="cal-head">
          <button type="button" className="cal-title" aria-expanded={months} onClick={() => setMonths((v) => !v)}>
            {months ? year : MONTHS[month]}
            {!months && <small>{year}</small>}
          </button>
          <button
            type="button"
            className="cal-round"
            aria-label={months ? 'Προηγούμενο έτος' : 'Προηγούμενος μήνας'}
            onClick={() => setCursor(shiftMonth(cursor, months ? -12 : -1))}
          >
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            className="cal-round"
            aria-label={months ? 'Επόμενο έτος' : 'Επόμενος μήνας'}
            onClick={() => setCursor(shiftMonth(cursor, months ? 12 : 1))}
          >
            <ChevronRight size={18} />
          </button>
        </div>

        {months ? (
          <div className="cal-months">
            {MONTHS.map((name, i) => (
              <button
                key={name}
                type="button"
                className={clsx('cal-month', i === month && 'on')}
                onClick={() => {
                  setMonths(false)
                  move(shiftMonth(cursor, i - month))
                }}
              >
                {MONTHS_SHORT[i]}
              </button>
            ))}
          </div>
        ) : (
          <>
            <div className="cal-grid cal-names" aria-hidden>
              {days.slice(0, 7).map((d) => (
                <span key={d}>{DAY_NAMES[parseISO(d).getDay()]}</span>
              ))}
            </div>
            <div className={clsx('cal-grid', props.week && 'cal-byweek')} onKeyDown={onArrows}>
              {days.map((d, i) => {
                const inWeek = !!chosen && d >= chosen.from && d <= chosen.to
                return (
                  <button
                    key={d}
                    type="button"
                    tabIndex={d === cursor ? 0 : -1}
                    data-cursor={d === cursor || undefined}
                    aria-label={fmtDMY(d)}
                    aria-pressed={props.week ? inWeek : d === props.value}
                    className={clsx(
                      'cal-day',
                      !d.startsWith(cursor.slice(0, 7)) && 'out',
                      d === now && 'now',
                      !props.week && d === props.value && 'on',
                      inWeek && 'inweek',
                      i % 7 === 0 && 'rowstart',
                      i % 7 === 6 && 'rowend',
                    )}
                    onClick={() => props.onPick(d)}
                  >
                    {parseISO(d).getDate()}
                  </button>
                )
              })}
            </div>
          </>
        )}

        <div className="cal-foot">
          <button type="button" className="cal-text" onClick={props.onClose}>
            Άκυρο
          </button>
          <button type="button" className="cal-now" onClick={() => props.onPick(now)}>
            {props.week ? 'Τρέχουσα εβδομάδα' : 'Σήμερα'}
          </button>
        </div>
      </div>
    </div>,
    document.querySelector('.la') ?? document.body,
  )
}
