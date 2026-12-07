import { CalendarDays } from 'lucide-react'
import { useState } from 'react'
import { CalendarDialog } from './Calendar'

/** A round calendar button that sits with the day arrows; the choice comes back as yyyy-mm-dd. */
export function DayPick(props: { value: string; label: string; week?: boolean; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className="da-cal" title={props.label} aria-label={props.label} onClick={() => setOpen(true)}>
        <CalendarDays size={17} aria-hidden />
      </button>
      {open && (
        <CalendarDialog
          value={props.value}
          title={props.label}
          week={props.week}
          onClose={() => setOpen(false)}
          onPick={(v) => {
            setOpen(false)
            if (v !== props.value) props.onChange(v)
          }}
        />
      )}
    </>
  )
}
