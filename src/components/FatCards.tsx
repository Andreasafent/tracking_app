import clsx from 'clsx'
import { Check } from 'lucide-react'
import { useNavigate } from 'react-router'
import type { Achievement } from '../lib/consistency'
import { diffDays, fmtDMY, type ISODate } from '../lib/dates'
import type { BurnCheck, Counter, Plan } from '../lib/fat'
import { num, signed } from '../lib/format'
import { KCAL_PER_KG } from '../lib/stats'

/** The kilo being burned right now: starts at 7700 kcal and starts over every time it is used up. */
export function NextKilo(props: { counter: Counter; start: ISODate; today: ISODate; scale: number | null; burn: BurnCheck | null }) {
  const { counter: c, start, today } = props
  const ahead = c.net >= 0
  // What the scale says since the start, next to what the calories say.
  const byCalories = -c.net / KCAL_PER_KG
  const behind = props.scale != null && props.scale < byCalories - 0.5

  return (
    <section className="da-card da-span2">
      <h3>Το επόμενο κιλό</h3>
      <div className="da-num st-score">
        {num(c.left, 0)}
        <small>kcal</small>
      </div>
      <div className="da-bar da-bar-thin" style={{ color: 'var(--green)' }}>
        <i style={{ width: `${(c.into / KCAL_PER_KG) * 100}%` }} />
      </div>
      <div className="da-dim st-sub">
        {c.days === 0
          ? start >= today
            ? `Μετράει αντίστροφα από ${KCAL_PER_KG.toLocaleString('el-GR')}, ${start === today ? 'με το τέλος της σημερινής μέρας' : `από ${fmtDMY(start)}`}`
            : 'Καμία καταγεγραμμένη μέρα ακόμα'
          : ahead
            ? `μέχρι το 0 · −${num(c.grams, 0)} γρ λίπος μέσα στο κιλό${c.kilos > 0 ? ` · ${c.kilos} ${c.kilos === 1 ? 'κιλό' : 'κιλά'} ολοκληρώθηκαν` : ''}`
            : `πάνω από την αρχή κατά ${num(-c.net, 0)} kcal (+${num(c.grams, 0)} γρ)`}
      </div>
      {c.days > 0 && props.scale != null && (
        <div className="da-dim st-weeknote">
          Ζυγαριά {signed(props.scale, 1)} kg · θερμίδες {signed(byCalories, 1)} kg
          {behind && ' · η ζυγαριά πέφτει πιο γρήγορα, το burn μάλλον είναι χαμηλό'}
        </div>
      )}
      {props.burn && (
        <div className="da-dim st-weeknote">
          Burn: ορίζεις {num(props.burn.used, 0)} kcal, η ζυγαριά δείχνει περίπου {num(props.burn.estimate, 0)} ({signed(props.burn.estimate - props.burn.used, 0)}) · τελευταίες 3 εβδομάδες
        </div>
      )}
    </section>
  )
}

/** What the weight goal asks of each day until the target date. */
export function GoalCard(props: { plan: Plan | null; target: ISODate; today: ISODate; hasGoal: boolean }) {
  const navigate = useNavigate()
  const p = props.plan
  const link = (
    <button type="button" className="st-link" onClick={() => navigate('/settings')}>
      Ρυθμίσεις
    </button>
  )

  if (!p) {
    return (
      <section className="da-card da-span2">
        <h3>Στόχος βάρους</h3>
        <div className="da-dim st-sub">{props.hasGoal ? 'Χρειάζεται καταγραφή βάρους τις τελευταίες 7 μέρες.' : 'Όρισε στόχο κιλών στις'} {!props.hasGoal && link}</div>
      </section>
    )
  }
  if (p.toLose <= 0) {
    return (
      <section className="da-card da-span2">
        <h3>Στόχος βάρους</h3>
        <div className="da-num st-score">
          {num(p.weight, 1)}
          <small>kg</small>
        </div>
        <div className="da-dim">Έφτασες τον στόχο των {num(p.goal, 1)} kg.</div>
      </section>
    )
  }

  const late = p.eta ? diffDays(props.target, p.eta) : null
  const heavy = p.deficit > 1000
  return (
    <section className="da-card da-span2">
      <h3>Στόχος βάρους</h3>
      <div className="da-num st-score">
        {num(p.toLose, 1)}
        <small>kg</small>
      </div>
      <div className="da-dim">
        {num(p.weight, 1)} → {num(p.goal, 1)} kg · {p.days} {p.days === 1 ? 'μέρα' : 'μέρες'} ως {fmtDMY(props.target)}
      </div>
      <div className="st-facts">
        <div>
          <span className="da-num">{num(p.deficit, 0)}</span>
          <span className="da-dim">kcal έλλειμμα τη μέρα</span>
        </div>
        <div>
          <span className="da-num">{p.intake == null ? '—' : num(p.intake, 0)}</span>
          <span className="da-dim">kcal πρόσληψη{p.burn != null && ` (burn ${num(p.burn, 0)})`}</span>
        </div>
        <div>
          <span className="da-num">{p.actual == null ? '—' : num(p.actual, 0)}</span>
          <span className="da-dim">πραγματικό έλλειμμα, 14 μέρες</span>
        </div>
        <div>
          <span className="da-num">{p.eta ? fmtDMY(p.eta) : '—'}</span>
          <span className="da-dim">
            {p.eta
              ? late != null && late > 0
                ? `στον τρέχοντα ρυθμό, ${late} μέρες μετά`
                : 'στον τρέχοντα ρυθμό, μέσα στην προθεσμία'
              : p.rate == null
                ? 'λίγες ζυγίσεις για πρόγνωση'
                : 'το βάρος δεν πέφτει τώρα'}
          </span>
        </div>
      </div>
      {p.deficitIfMissed != null && (
        <div className="da-dim st-weeknote">
          Μια μέρα στη συντήρηση ανεβάζει το έλλειμμα στις υπόλοιπες σε {num(p.deficitIfMissed, 0)} kcal ({signed(p.deficitIfMissed - p.deficit, 0)}).
        </div>
      )}
      {heavy && <div className="st-weeknote text-warn">Πάνω από 1.000 kcal έλλειμμα τη μέρα είναι πολύ απαιτητικό. Σκέψου μακρύτερη προθεσμία ή μικρότερο στόχο.</div>}
    </section>
  )
}

export function KiloTrophies(props: { list: Achievement[]; start: ISODate }) {
  return (
    <section className="da-card da-full">
      <h3>
        Κιλά λίπους από {fmtDMY(props.start)} <span className="da-dim">{props.list.filter((a) => a.earned).length}/{props.list.length}</span>
      </h3>
      <ul className="st-trophies">
        {props.list.map((a) => (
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
                <div className="st-trophy-sub">{a.note}</div>
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
