import clsx from 'clsx'
import { useMemo, useState } from 'react'
import { TrendChart } from '../components/Charts'
import { PageHeader } from '../components/PageHeader'
import { ErrorNote, Field, Loading, Segmented, Select } from '../components/ui'
import { useSummaryHistory } from '../lib/api'
import type { DailySummary } from '../lib/database.types'
import { addDays, today } from '../lib/dates'
import { num, signed } from '../lib/format'
import { buckets, correlation, METRICS, metric, MIN_DAYS, pairs, patterns, strength, type Days } from '../lib/insights'
import '../styles/extras.css'

type Span = '90' | '180' | 'all'

/** ΣΥΣΧΕΤΙΣΕΙΣ: how what you log moves together. */
export function Insights() {
  const history = useSummaryHistory()
  const [span, setSpan] = useState<Span>('all')
  const [x, setX] = useState('sleep_hours')
  const [y, setY] = useState('energy')
  const [lag, setLag] = useState<'0' | '1'>('0')

  const days: Days = useMemo(() => {
    const t = today()
    const from = span === 'all' ? '' : addDays(t, -Number(span))
    const rows = (history.data ?? []).filter((d): d is DailySummary & { date: string } => !!d.date && d.date <= t && d.date >= from)
    return new Map(rows.map((d) => [d.date, d]))
  }, [history.data, span])
  const found = useMemo(() => patterns(days), [days])

  const mx = metric(x)
  const my = metric(y)
  const p = useMemo(() => pairs(days, mx, my, lag === '1' ? 1 : 0), [days, mx, my, lag])
  const r = correlation(p)
  const bars = p.length >= MIN_DAYS ? buckets(p, mx) : []
  const options = METRICS.map((m) => ({ value: m.key, label: m.label }))

  return (
    <div className="da da-flat">
      <PageHeader title="Συσχετίσεις" sub={`${days.size} μέρες με δεδομένα`} />
      <div className="in-span">
        <Segmented
          value={span}
          onChange={setSpan}
          options={[
            { value: '90', label: '3 μήνες' },
            { value: '180', label: '6 μήνες' },
            { value: 'all', label: 'Όλα' },
          ]}
        />
      </div>

      <ErrorNote error={history.error} />
      {history.isLoading && <Loading />}

      <div className="da-grid">
        <section className="da-card da-full in-pick">
          <h3>Δες μια σχέση</h3>
          <Field label="Όταν αλλάζει">
            <Select value={x} onChange={setX} options={options} />
          </Field>
          <Field label="Τι γίνεται με">
            <Select value={y} onChange={setY} options={options.filter((o) => !metric(o.value).yesNo)} />
          </Field>
          <div className="in-lag">
            <Segmented
              value={lag}
              onChange={setLag}
              options={[
                { value: '0', label: 'Ίδια μέρα' },
                { value: '1', label: 'Επόμενη μέρα' },
              ]}
            />
          </div>
          {bars.length < 2 ? (
            <p className="da-empty">Δεν φτάνουν τα δεδομένα για αυτόν τον συνδυασμό.</p>
          ) : (
            <>
              <p className="in-verdict">{verdict(r)}</p>
              <TrendChart
                kind="bar"
                data={bars}
                x="label"
                series={[{ key: 'value', label: `Μ.Ο. ${my.label}`, color: 'var(--series-1)', digits: my.digits, unit: my.unit }]}
              />
              <p className="da-dim">
                Μέσος όρος «{my.label}» ανά «{mx.label}» · {p.length} μέρες
                {r != null && ` · r = ${num(r, 2)}`}
              </p>
            </>
          )}
        </section>

        <h3 className="in-heading da-full">Μοτίβα που φαίνονται στα δεδομένα σου</h3>
        {history.isSuccess && !found.length && <p className="da-empty da-full">Κανένα καθαρό μοτίβο σε αυτή την περίοδο.</p>}
        {found.map((f) => (
          <section key={f.key} className="da-card da-full">
            <h3>{f.title}</h3>
            <div className="da-dim">σε σύγκριση {f.versus}</div>
            <ul className="in-effects">
              {f.effects.map((e) => {
                const diff = e.with - e.without
                const good = e.outcome.better && (diff > 0) === (e.outcome.better === 'high')
                return (
                  <li key={e.outcome.key}>
                    <span className="in-name">
                      {e.outcome.label}
                      <small>
                        {strength(e.size)} διαφορά · {e.nWith} / {e.nWithout} μέρες
                      </small>
                    </span>
                    <span className="in-values">
                      <b>{num(e.with, e.outcome.digits || 0)}</b> vs {num(e.without, e.outcome.digits || 0)}
                    </span>
                    <span className={clsx('in-diff', e.outcome.better && (good ? 'good' : 'bad'))}>
                      {signed(diff, e.outcome.digits || 1)}
                    </span>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
        <p className="da-dim da-full">
          Δείχνουν τι συμβαίνει μαζί, όχι τι προκαλεί τι. Με λίγες μέρες στη μία ομάδα, μια διαφορά μπορεί να είναι σύμπτωση.
        </p>
      </div>
    </div>
  )
}

function verdict(r: number | null): string {
  if (r == null || Math.abs(r) < 0.1) return 'Δεν φαίνεται σχέση.'
  const size = Math.abs(r) >= 0.5 ? 'Ισχυρή' : Math.abs(r) >= 0.3 ? 'Μέτρια' : 'Αδύναμη'
  return `${size} σχέση: όσο ανεβαίνει το πρώτο, το δεύτερο τείνει να ${r > 0 ? 'ανεβαίνει' : 'πέφτει'}.`
}
