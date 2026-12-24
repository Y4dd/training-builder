import { useId, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { Icon, ICONS } from './Icon'
import { grouped, hintsFor, problemWith, type FieldDef } from './pack'
import { listOf, rowsOf } from './worksheets'
import './field.css'

export function Source({ hint }: { hint: { source?: string } }) {
  return hint.source && <> <cite className="source">{hint.source}</cite></>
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

/** Sets a question under the one whose answer led to it. */
export function Follows({ depth, children }: { depth: number | undefined; children: ReactNode }) {
  return depth ? <div className="follows" style={{ '--under': depth } as CSSProperties}>{children}</div> : children
}

export type Hints = { text: string; source?: string }[]

type Props = {
  field: FieldDef
  /** Undefined until something is written, which an empty text is not. */
  value: string | undefined
  problem?: string | undefined
  /** An earlier answer that this one starts as. */
  start?: string
  /** Hints that depend on the project, after the field's own. */
  more?: Hints
  /** `undo` names a change that takes something away. */
  onChange: (value: string, undo?: string) => void
}

export function Field(props: Props) {
  const { field, value = '', start = '', more = [], onChange } = props
  const own = useId()
  if (field.type === 'choice') return <Choice {...props} name={own} />
  if (field.type === 'list') return <List {...props} />
  const problem = 'problem' in props ? props.problem : problemWith(field, value)
  const id = `field-${field.id}`
  const hints = [...hintsFor(field), ...more]
  const kept = props.value === undefined && start !== ''
  const about = [hints.length > 0 && `${id}-hints`, problem && `${id}-problem`, kept && `${id}-start`].filter(Boolean).join(' ')
  const shared = { id, value: kept ? start : value, 'aria-describedby': about || undefined }
  const focus = () => document.getElementById(id)?.focus() // the button goes once there is an answer
  return (
    <div className="field">
      <div className="field-top">
        <label htmlFor={id}>{field.label}</label>
        {field.na && !value.trim() && (
          <button type="button" className="quiet" onClick={() => { onChange(field.na!); focus() }}>
            {field.na}<span className="visually-hidden"> for {field.label}</span>
          </button>
        )}
      </div>
      <FieldHints id={id} hints={hints} />
      {start && (kept || !value.trim()) && (
        <p className="field-start">
          <span id={`${id}-start`}>{kept ? 'This is your description as you last wrote it. Change it here, or keep it.' : 'You emptied this description.'}</span>
          <button type="button" className="quiet" onClick={() => { onChange(start); focus() }}>{kept ? 'Keep it as it is' : 'Bring back the last one'}</button>
        </p>
      )}
      {field.type === 'longtext' ? (
        <textarea {...shared} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input {...shared} onChange={(e) => onChange(e.target.value)} />
      )}
      {problem && <Tip id={`${id}-problem`}>{problem}</Tip>}
    </div>
  )
}

export function FieldHints({ id, hints }: { id?: string; hints: Hints }) {
  return hints.length > 0 && (
    <ul id={id && `${id}-hints`} className="field-hints">
      {hints.map((h) => <li key={h.text}>{h.text}<Source hint={h} /></li>)}
    </ul>
  )
}

function Choice({ field, value, more = [], name, onChange }: Props & { name: string }) {
  if (field.type !== 'choice') return null
  const id = `field-${field.id}`
  const hints = [...hintsFor(field), ...more]
  return (
    <fieldset className="choices" aria-describedby={hints.length ? `${id}-hints` : undefined}>
      <legend>{field.label}</legend>
      <FieldHints id={id} hints={hints} />
      <div className={field.stack ? 'choices' : 'choices-short'}>
        {field.options.map((o, n) => (
          <label key={o.id}>
            <input
              // Where a blank opens, and the one the keyboard would reach.
              id={(value ? o.id === value : n === 0) ? id : undefined}
              type="radio"
              name={name}
              checked={value === o.id}
              onChange={() => onChange(o.id)}
            />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

const UP = 'M8 13V3M4 7l4-4 4 4'
const DOWN = 'M8 3v10M4 9l4 4 4-4'

function List({ field, value, more = [], onChange }: Props) {
  const list = useRef<HTMLOListElement>(null)
  // Rows have no ids, so each change says where the keyboard goes once it is drawn.
  const then = useRef<(() => void) | null>(null)
  useLayoutEffect(() => {
    then.current?.()
    then.current = null
  })
  if (field.type !== 'list') return null
  const { columns } = field
  const id = `field-${field.id}`
  const blank = () => columns.map(() => '')
  const stored = rowsOf(value)
  const rows = stored.length ? stored : [blank()]
  const na = field.na !== undefined && value === field.na
  const row = (n: number) => list.current?.children[n]
  const cell = (n: number) => row(n)?.querySelector('textarea')?.focus()
  // An added row is empty, and must still be there to type in.
  const save = (next: string[][], undo?: string) => onChange(next.length > 1 ? JSON.stringify(next) : listOf(next), undo)
  const move = (from: number, to: number) => {
    const next = rows.with(to, rows[from]!).with(from, rows[to]!)
    then.current = () => {
      const [up, down] = row(to)!.querySelectorAll<HTMLButtonElement>('.rows-move')
      const [same, other] = to < from ? [up, down] : [down, up]
      ;(same!.disabled ? other : same)!.focus()
    }
    save(next)
  }
  const hints = [...hintsFor(field), ...more]
  return (
    <div className="field" role="group" aria-labelledby={`${id}-label`} aria-describedby={hints.length ? `${id}-hints` : undefined}>
      <div className="field-top">
        <p id={`${id}-label`} className="field-label">{field.label}</p>
        {field.na && !stored.length && !na && (
          <button type="button" className="quiet" onClick={() => { then.current = () => list.current?.focus(); onChange(field.na!) }}>
            {field.na}<span className="visually-hidden"> for {field.label}</span>
          </button>
        )}
      </div>
      <FieldHints id={id} hints={hints} />
      {na ? (
        <p className="field-start" id={id} tabIndex={-1}>
          <span>{field.na}</span>
          <button type="button" className="quiet" onClick={() => { then.current = () => cell(0); onChange('') }}>{field.add}</button>
        </p>
      ) : (
        <>
          <div className="rows" data-order={field.order || undefined} style={{ '--columns': columns.length } as CSSProperties}>
            {columns.length > 1 && <p className="rows-head" aria-hidden="true">{columns.map((c) => <span key={c}>{c}</span>)}</p>}
            <ol ref={list}>
              {rows.map((r, n) => (
                <li key={n}>
                  <span className="rows-number" aria-hidden="true">{n + 1}.</span>
                  {columns.map((c, at) => (
                    <div key={c} className="rows-cell" data-label={columns.length > 1 ? c : undefined}>
                      <textarea
                        id={n === 0 && at === 0 ? id : undefined}
                        rows={1}
                        aria-label={`${c} ${n + 1}`}
                        value={r[at] ?? ''}
                        onChange={(e) => save(rows.with(n, columns.map((_, i) => (i === at ? e.target.value : (r[i] ?? '')))))}
                      />
                    </div>
                  ))}
                  <span className="rows-tools">
                    {field.order && rows.length > 1 && (
                      <>
                        <button type="button" className="quiet rows-move" aria-label={`Move ${n + 1} up`} title="Move up" disabled={n === 0} onClick={() => move(n, n - 1)}><Icon d={UP} /></button>
                        <button type="button" className="quiet rows-move" aria-label={`Move ${n + 1} down`} title="Move down" disabled={n === rows.length - 1} onClick={() => move(n, n + 1)}><Icon d={DOWN} /></button>
                      </>
                    )}
                    {stored.length > 0 && (
                      <button
                        type="button"
                        className="quiet rows-remove"
                        aria-label={`Remove ${n + 1}`}
                        title="Remove"
                        onClick={() => {
                          const text = r.find((c) => c.trim())?.trim()
                          then.current = () => cell(Math.max(0, Math.min(n, rows.length - 2)))
                          save(rows.toSpliced(n, 1), text && `Removed “${text}”`)
                        }}
                      >
                        <Icon d={ICONS.close} />
                      </button>
                    )}
                  </span>
                </li>
              ))}
            </ol>
          </div>
          <button
            type="button"
            className="quiet rows-add"
            onClick={() => {
              then.current = () => cell(rows.length)
              save([...rows, blank()])
            }}
          >
            {field.add}
          </button>
        </>
      )}
    </div>
  )
}
