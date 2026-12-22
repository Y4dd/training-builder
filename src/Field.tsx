import type { ReactNode } from 'react'
import { Icon, ICONS } from './Icon'
import { grouped, hintsFor, problemWith, type FieldDef, type Hint } from './pack'

export function Source({ hint }: { hint: Hint }) {
  return <cite className="source">{hint.source}</cite>
}

/** Advice on an answer that is already written. */
export function Tip({ id, children }: { id?: string; children: ReactNode }) {
  return <p id={id} className="field-problem"><Icon d={ICONS.info} />{children}</p>
}

/** Fields in order, with each run that shares a group under its heading. */
export function Groups({ fields, children }: { fields: FieldDef[]; children: (field: FieldDef) => ReactNode }) {
  return grouped(fields).map((run) => run.group
    ? <fieldset key={run.fields[0]!.id} className="field-group"><legend>{run.group}</legend>{run.fields.map(children)}</fieldset>
    : run.fields.map(children))
}

export function Field({ field, value, problem = problemWith(field, value), onChange }: {
  field: FieldDef
  value: string
  problem?: string | undefined
  onChange: (value: string) => void
}) {
  const id = `field-${field.id}`
  const hints = hintsFor(field)
  const about = [hints.length > 0 && `${id}-hints`, problem && `${id}-problem`].filter(Boolean).join(' ')
  const props = { id, value, 'aria-describedby': about || undefined }
  return (
    <div className="field">
      <div className="field-top">
        <label htmlFor={id}>{field.label}</label>
        {field.na && !value.trim() && (
          <button
            type="button"
            className="quiet"
            onClick={() => {
              onChange(field.na!)
              document.getElementById(id)?.focus() // the button goes once there is an answer
            }}
          >
            {field.na}<span className="visually-hidden"> for {field.label}</span>
          </button>
        )}
      </div>
      {hints.length > 0 && (
        <ul id={`${id}-hints`} className="field-hints">
          {hints.map((h) => <li key={h.text}>{h.text} <Source hint={h} /></li>)}
        </ul>
      )}
      {field.type === 'longtext' ? (
        <textarea {...props} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input {...props} onChange={(e) => onChange(e.target.value)} />
      )}
      {problem && <Tip id={`${id}-problem`}>{problem}</Tip>}
    </div>
  )
}
