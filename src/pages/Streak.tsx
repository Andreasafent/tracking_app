import clsx from 'clsx'
import { ArrowUpRight, Check, ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { DayPick } from '../components/DayPick'
import { GoalCard, KiloTrophies, NextKilo } from '../components/FatCards'
import { ErrorNote, Loading, Segmented } from '../components/ui'
import { useAppSettings, useBalanceHistory, useIntakeHistory, usePeriods, useTrainingPlans } from '../lib/api'
import {
  DEFAULT_LIMITS,
  LEVEL_NAME,
  monthAchievements,
  scoreDays,
  streaks,
  tally,
  yearAchievements,
  yearWeeks,
  type Day,
} from '../lib/consistency'
import { burnCheck, fatCounter, goalPlan, kiloAchievements, weightOn } from '../lib/fat'
import { DEFAULT_COUNTDOWN, MONTHS, MONTHS_SHORT, addDays, eachDay, fmtDMY, fmtDayDMY, monthRange, parseISO, statsWeek, today } from '../lib/dates'
import { num, signed } from '../lib/format'
import '../styles/pages.css'
import '../styles/streak.css'

type View = 'month' | 'year'

const WEEKDAYS = ['Δε', 'Τρ', 'Τε', 'Πε', 'Πα', 'Σα', 'Κυ'] // Monday first
const weekday = (d: string) => (parseISO(d).getDay() + 6) % 7
const monthKey = (year: number, month: number) => {
  const d = new Date(year, month - 1, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

const describe = (date: string, day: Day | undefined) =>
  day
    ? `${fmtDMY(date)} · ${LEVEL_NAME[day.level]} · ${num(day.kcal, 0)} από ${num(day.target, 0)} (${signed(day.diff, 0)})`
    : `${fmtDMY(date)} · χωρίς καταγραφή`

/** STREAK: how consistently the food matched the day's calorie target, as a grid of coloured days. */
export function Streak() {
  const history = useIntakeHistory()
  const plans = useTrainingPlans()
  const periods = usePeriods()
  const settings = useAppSettings()
  const balance = useBalanceHistory()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [picked, setPicked] = useState<string | null>(null)

  const now = today()
  const view: View = params.get('v') === 'year' ? 'year' : 'month'
  const m = /^\d{4}-\d{2}$/.test(params.get('m') ?? '') ? params.get('m')! : now.slice(0, 7)
  const [year, month] = m.split('-').map(Number)
  const show = (v: View, key: string) => {
    setPicked(null)
    setParams({ v, m: key }, { replace: true })
  }
  const step = (n: number) => show(view, view === 'month' ? monthKey(year, month + n) : monthKey(year + n, month))
  const isNow = view === 'month' ? m === now.slice(0, 7) : year === Number(now.slice(0, 4))

  const limits = settings.data ?? DEFAULT_LIMITS
  const days = useMemo(
    () => scoreDays(history.data ?? [], plans.data ?? [], periods.data ?? [], limits, now),
    [history.data, plans.data, periods.data, limits, now],
  )

  const first = days.keys().next().value ?? now
  const yesterday = addDays(now, -1)
  const all = useMemo(() => streaks(days, first, yesterday), [days, first, yesterday])
  const range = view === 'month' ? monthRange(year, month) : { from: `${year}-01-01`, to: `${year}-12-31` }
  const prevRange =
    view === 'month'
      ? monthRange(...(monthKey(year, month - 1).split('-').map(Number) as [number, number]))
      : { from: `${year - 1}-01-01`, to: `${year - 1}-12-31` }
  const within = (r: { from: string; to: string }) => [...days.values()].filter((d) => d.date >= r.from && d.date <= r.to)
  const current = within(range)
  const t = tally(current)
  const prev = tally(within(prevRange))
  // Achievements belong to what is on screen (a month or a calendar year), so each starts over by itself.
  const trophies =
    view === 'month'
      ? monthAchievements(days, range.from, range.to, now, prev.score)
      : yearAchievements(days, range.from, yesterday < range.to ? yesterday : range.to)
  const periodBest = streaks(days, range.from, range.to).best
  const prevName = view === 'month' ? MONTHS[parseISO(prevRange.from).getMonth()] : String(year - 1)

  const byWeekday = WEEKDAYS.map((name, i) => ({ name, ...tally(current.filter((d) => weekday(d.date) === i)) }))
  const week = statsWeek(now)

  const selected = picked && picked >= range.from && picked <= range.to ? picked : null
  const selectedDay = selected ? days.get(selected) : undefined

  const rows = balance.data ?? []
  // The counter starts on the day chosen in the settings; today until one is chosen.
  const kiloStart = settings.data?.kilo_start ?? now
  const counter = useMemo(() => fatCounter(rows, kiloStart, now), [rows, kiloStart, now])
  const kiloTrophies = useMemo(() => kiloAchievements(rows, kiloStart, now), [rows, kiloStart, now])
  const target = settings.data?.countdown_date ?? DEFAULT_COUNTDOWN
  const plan = useMemo(() => goalPlan(rows, settings.data?.goal_weight ?? null, target, now), [rows, settings.data?.goal_weight, target, now])
  const burn = useMemo(() => burnCheck(rows, now), [rows, now])
  const nowWeight = weightOn(rows, now)
  const startWeight = weightOn(rows, kiloStart)
  const scale = nowWeight != null && startWeight != null ? nowWeight - startWeight : null

  const loading = balance.isLoading || history.isLoading || plans.isLoading || periods.isLoading || settings.isLoading

  return (
    <div className="da da-flat">
      <header className="da-top">
        <div>
          <h2 className="da-title">{view === 'month' ? MONTHS[month - 1] : year}</h2>
          <div className="da-date">{view === 'month' ? year : 'όλη η χρονιά'}</div>
        </div>
        <div className="da-nav">
          <DayPick value={`${m}-01`} label="Επιλογή μήνα" onChange={(v) => show(view, v.slice(0, 7))} />
          <button type="button" className="da-today" disabled={isNow} onClick={() => show(view, now.slice(0, 7))}>
            Τώρα
          </button>
          <button type="button" aria-label={view === 'month' ? 'Προηγούμενος μήνας' : 'Προηγούμενο έτος'} onClick={() => step(-1)}>
            <ChevronLeft size={18} />
          </button>
          <button type="button" aria-label={view === 'month' ? 'Επόμενος μήνας' : 'Επόμενο έτος'} onClick={() => step(1)}>
            <ChevronRight size={18} />
          </button>
        </div>
      </header>

      <ErrorNote error={balance.error ?? history.error ?? plans.error ?? periods.error ?? settings.error} />

      {loading ? (
        <Loading />
      ) : (
        <>
          <div className="st-switch">
            <Segmented<View>
              value={view}
              onChange={(v) => show(v, m)}
              options={[
                { value: 'month', label: 'Μήνας' },
                { value: 'year', label: 'Έτος' },
              ]}
            />
          </div>

          <div className="da-grid">
            <section className="da-card da-dark da-span2">
              <div className="da-row">
                <span>Τρέχον σερί</span>
              </div>
              <div className="da-num da-hero">
                {all.current}
                <small>{all.current === 1 ? 'μέρα' : 'μέρες'}</small>
              </div>
              <div className="da-caption">
                ρεκόρ <b>{all.best}</b> · καλύτερο {view === 'month' ? 'του μήνα' : 'της χρονιάς'} <b>{periodBest}</b>
              </div>
            </section>

            <section className="da-card da-span2">
              <h3>Σκορ {view === 'month' ? 'μήνα' : 'χρονιάς'}</h3>
              <div className="da-num st-score">
                {t.score ?? '—'}
                {t.score != null && <small>%</small>}
              </div>
              <div className="da-dim">
                {t.score != null && prev.score != null
                  ? `${signed(t.score - prev.score, 0)} μονάδες από ${prevName} (${prev.score}%)`
                  : t.score == null
                    ? 'καμία καταγεγραμμένη μέρα'
                    : `χωρίς δεδομένα για ${prevName}`}
              </div>
              <div className="st-counts">
                {(['green', 'yellow', 'red'] as const).map((level) => (
                  <div key={level}>
                    <span className="da-num">{t[level]}</span>
                    <span className="da-dim">
                      <i className={`st-dot st-${level}`} />
                      {level === 'green' ? 'πράσινες' : level === 'yellow' ? 'κίτρινες' : 'κόκκινες'}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            <NextKilo counter={counter} start={kiloStart} today={now} scale={scale} burn={burn} />

            <GoalCard plan={plan} target={target} today={now} hasGoal={!!settings.data?.goal_weight} />

            <section className="da-card da-full">
              {view === 'month' ? (
                <MonthGrid from={range.from} to={range.to} days={days} selected={selected} onSelect={setPicked} />
              ) : (
                <YearGrid year={year} days={days} selected={selected} onSelect={setPicked} />
              )}

              <div className="st-legend">
                <span>
                  <i className="st-dot st-green" />−{limits.green_under} έως +{limits.green_over}
                </span>
                <span>
                  <i className="st-dot st-yellow" />
                  ως −{limits.yellow_under} / +{limits.yellow_over}
                </span>
                <span>
                  <i className="st-dot st-red" />
                  πιο έξω
                </span>
                <span>
                  <i className="st-dot st-none" />
                  χωρίς καταγραφή
                </span>
                <button type="button" className="st-link" onClick={() => navigate('/settings')}>
                  Αλλαγή ορίων
                </button>
              </div>

              {selected && (
                <div className="st-detail anim-fade">
                  <div>
                    <b>{fmtDayDMY(selected)}</b>
                    <div className="da-dim">
                      {selectedDay
                        ? `${num(selectedDay.kcal, 0)} από ${num(selectedDay.target, 0)} kcal · ${signed(selectedDay.diff, 0)} · ${LEVEL_NAME[selectedDay.level].toLowerCase()}`
                        : selected >= now
                          ? 'χρωματίζεται αφού τελειώσει η μέρα'
                          : 'χωρίς καταγραφή'}
                    </div>
                  </div>
                  <button type="button" className="st-open" onClick={() => navigate(`/macros?d=${selected}`)}>
                    MACROS <ArrowUpRight size={15} />
                  </button>
                </div>
              )}
            </section>

            <section className="da-card da-span2">
              <h3>Αυτή η εβδομάδα</h3>
              <div className="st-week">
                {eachDay(week.from, week.to).map((date) => {
                  const day = days.get(date)
                  return (
                    <div key={date} title={describe(date, day)}>
                      <i className={clsx('st-box', day ? `st-${day.level}` : date >= now ? 'st-open-day' : 'st-none', date === now && 'st-today')} />
                      <span className="da-dim">{WEEKDAYS[weekday(date)]}</span>
                    </div>
                  )
                })}
              </div>
              <div className="da-dim st-weeknote">
                {eachDay(week.from, week.to).filter((d) => days.get(d)?.level === 'green').length} πράσινες ·{' '}
                {eachDay(week.from, week.to).filter((d) => d >= now).length} μέρες ανοιχτές
              </div>
            </section>

            <section className="da-card da-span2">
              <h3>Πού ξεφεύγεις</h3>
              <div className="st-sides">
                <div>
                  <span className="da-num">{t.redOver}</span>
                  <span className="da-dim">κόκκινες από υπέρβαση</span>
                </div>
                <div>
                  <span className="da-num">{t.redUnder}</span>
                  <span className="da-dim">κόκκινες από υποφαγία</span>
                </div>
              </div>
              <div className="da-dim st-sub">Μέρες κάθε χρώματος ανά ημέρα της εβδομάδας</div>
              <ul className="st-weekdays">
                {byWeekday.map((w) => (
                  <li key={w.name}>
                    <span>{w.name}</span>
                    <div className="st-stack">
                      {(['green', 'yellow', 'red'] as const).map(
                        (level) => w[level] > 0 && <i key={level} className={`st-${level}`} style={{ width: `${(w[level] / w.logged) * 100}%` }} />,
                      )}
                    </div>
                    <b>{w.score == null ? '—' : `${w.score}%`}</b>
                  </li>
                ))}
              </ul>
            </section>

            <section className="da-card da-full">
              <h3>
                Επιτεύγματα {view === 'month' ? `· ${MONTHS[month - 1]} ${year}` : year} <span className="da-dim">{trophies.filter((a) => a.earned).length}/{trophies.length}</span>
              </h3>
              <ul className="st-trophies">
                {trophies.map((a) => (
                  <li key={a.id} className={clsx(a.earned && 'got')}>
                    <div className="st-trophy-name">
                      {a.name}
                      {a.earned && <Check size={16} />}
                    </div>
                    {a.earned ? (
                      <div className="st-trophy-sub">από {fmtDMY(a.earned)}</div>
                    ) : (
                      <>
                        <div className="da-bar da-bar-thin" style={{ color: 'var(--green)' }}>
                          <i style={{ width: `${(a.have / a.need) * 100}%` }} />
                        </div>
                        <div className="st-trophy-sub">{a.note ?? `${a.have}/${a.need}`}</div>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            </section>

            <KiloTrophies list={kiloTrophies} start={kiloStart} />
          </div>
        </>
      )}
    </div>
  )
}

type GridProps = { days: Map<string, Day>; selected: string | null; onSelect: (d: string) => void }

/** One month as a calendar; each logged day shows how far from the target it was. */
function MonthGrid(props: GridProps & { from: string; to: string }) {
  const now = today()
  return (
    <div className="st-month">
      {WEEKDAYS.map((d) => (
        <span key={d} className="st-dayname">
          {d}
        </span>
      ))}
      {eachDay(props.from, props.to).map((date, i) => {
        const day = props.days.get(date)
        return (
          <button
            key={date}
            type="button"
            style={i === 0 ? { gridColumnStart: weekday(date) + 1 } : undefined}
            className={clsx(
              'st-cell',
              day ? `st-${day.level}` : date >= now ? 'st-open-day' : 'st-none',
              date === now && 'st-today',
              date === props.selected && 'st-selected',
            )}
            title={describe(date, day)}
            aria-label={describe(date, day)}
            aria-pressed={date === props.selected}
            onClick={() => props.onSelect(date)}
          >
            <span>{parseISO(date).getDate()}</span>
            {day && <small>{signed(day.diff, 0)}</small>}
          </button>
        )
      })}
    </div>
  )
}

/** A year of small squares, one column per Monday-to-Sunday week. */
function YearGrid(props: GridProps & { year: number }) {
  const now = today()
  const weeks = yearWeeks(props.year)
  const scroller = useRef<HTMLDivElement>(null)

  // On narrow screens start at the latest weeks of the current year rather than at January.
  useEffect(() => {
    const el = scroller.current
    if (!el) return
    const col = weeks.findIndex((w) => w.includes(now))
    el.scrollLeft = col < 0 ? 0 : ((col + 3) / weeks.length) * el.scrollWidth - el.clientWidth
  }, [props.year])

  return (
    <div ref={scroller} data-no-swipe className="st-yearscroll">
      <div className="st-year" style={{ gridTemplateColumns: `22px repeat(${weeks.length}, minmax(12px, 1fr))` }}>
        {WEEKDAYS.map((d, i) => (
          <span key={d} className="st-rowname" style={{ gridColumn: 1, gridRow: i + 2 }}>
            {i % 2 === 0 ? d : ''}
          </span>
        ))}
        {weeks.map((w, col) => {
          const start = w.find((d) => d?.endsWith('-01'))
          return (
            start && (
              <span key={start} className="st-monthname" style={{ gridColumn: col + 2, gridRow: 1 }}>
                {MONTHS_SHORT[parseISO(start).getMonth()]}
              </span>
            )
          )
        })}
        {weeks.map((w, col) =>
          w.map((date, row) => {
            if (!date) return null
            const day = props.days.get(date)
            return (
              <button
                key={date}
                type="button"
                tabIndex={-1}
                style={{ gridColumn: col + 2, gridRow: row + 2 }}
                className={clsx(
                  'st-square',
                  day ? `st-${day.level}` : date >= now ? 'st-open-day' : 'st-none',
                  date === now && 'st-today',
                  date === props.selected && 'st-selected',
                )}
                title={describe(date, day)}
                aria-label={describe(date, day)}
                onClick={() => props.onSelect(date)}
              />
            )
          }),
        )}
      </div>
    </div>
  )
}
