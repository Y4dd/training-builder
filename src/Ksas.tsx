import { type CSSProperties, type FormEvent, type KeyboardEvent, type MouseEvent, useEffect, useId, useRef, useState } from 'react'
import { Icon, ICONS } from './Icon'
import {
  addKsa, bareKsa, find, type Item, type KsaType, ksaLabel, ksas, ksasFor, link, markReviewed, NEEDS_FIRST, outline, type OutlineLine,
  type Project, removeItem, REQUIRED_BY, type Review, reviews, sameLink, setValue, unlink,
} from './model'
import { isDone, markLooked } from './progress'
import { ReviewNote } from './ReviewNote'
import type { Update } from './useProject'
import { Empty, type Entry, useWalk, Walker, type WalkProps } from './Walker'
import './ksas.css'

type Props = { project: Project; update: Update }

const TYPES: { type: KsaType; one: string; many: string }[] = [
  { type: 'K', one: 'Knowledge', many: 'Knowledge' },
  { type: 'S', one: 'Skill', many: 'Skills' },
  { type: 'A', one: 'Ability', many: 'Abilities' },
]

const prefix = (type: string | undefined) => (type === 'K' ? 'Know' : 'Know how to')
const textOf = (item: Item) => item.values.text?.trim() || '(no text yet)'
const count = (n: number) => `${n} KSA${n === 1 ? '' : 's'}`

function ksaReviews(p: Project): Review[] {
  return reviews(p).filter((r) => r.item.kind === 'ksa' && r.link.field === REQUIRED_BY)
}

/** Folds `drop` into `keep`: its links move over, and whatever linked to it links to `keep`. */
export function mergeKsa(p: Project, keep: string, drop: string): Project {
  const dropped = find(p, drop)
  if (!dropped || !find(p, keep) || keep === drop) return p
  const items = p.items.filter((i) => i.id !== drop).map((i) => {
    const kept = i.id === keep
    const links = (kept ? [...i.links, ...dropped.links] : i.links)
      .map((l) => (l.to === drop ? { ...l, to: keep } : l))
      .filter((l) => l.field !== NEEDS_FIRST || l.to !== i.id)
    return {
      ...i,
      values: kept ? { ...dropped.values, ...i.values } : i.values, // a decision made on only one of them stays
      links: links.filter((l, n) => links.findIndex((x) => sameLink(x, l)) === n),
    }
  })
  return { ...p, items }
}

function KsaReview({ review, path, onDone }: {
  review: Review
  path?: string | undefined
  onDone: (e: MouseEvent<HTMLButtonElement>) => void
}) {
  return (
    <ReviewNote
      review={review}
      subject={`Line ${path}`}
      gone={`This outline line was removed: “${review.was || '(no text)'}”.`}
      about={ksaLabel(review.item)}
      onDone={onDone}
    />
  )
}

/** Every line, as a list to jump around in. One stop for the keyboard, with the arrow keys inside it. */
function LineList({ lines, entries, counts, at, onGo }: {
  lines: OutlineLine[]
  entries: Entry[]
  counts: number[]
  at: number
  onGo: (n: number) => void
}) {
  const list = useRef<HTMLOListElement>(null)
  // In braces: newer browsers return a promise here, which React would take for a cleanup.
  useEffect(() => { list.current?.children[at]?.scrollIntoView?.({ block: 'nearest' }) }, [at])
  const onKeyDown = (e: KeyboardEvent, i: number) => {
    const to = e.key === 'ArrowDown' ? i + 1 : e.key === 'ArrowUp' ? i - 1 : -1
    if (!lines[to]) return
    e.preventDefault()
    onGo(to)
    list.current!.children[to]!.querySelector('button')!.focus()
  }
  return (
    <ol className="walk-lines" aria-label="Lines" ref={list}>
      {lines.map((l, i) => (
        <li key={l.item.id} data-task={l.depth === 0 || undefined} style={{ '--depth': Math.min(l.depth, 4) } as CSSProperties}>
          <button
            type="button"
            tabIndex={i === at ? 0 : -1}
            aria-current={i === at || undefined}
            onClick={() => onGo(i)}
            onKeyDown={(e) => onKeyDown(e, i)}
          >
            <span className="number">{l.number}.</span>
            <span>{textOf(l.item)}</span>
            <span className={entries[i]!.flagged ? 'state is-flagged' : 'state'}>
              {counts[i]! > 0 && count(counts[i]!)}
              {entries[i]!.flagged
                ? <><Icon d={ICONS.flag} /><span className="visually-hidden">needs review</span></>
                : entries[i]!.done && <><Icon d={ICONS.check} /><span className="visually-hidden">looked at</span></>}
            </span>
          </button>
        </li>
      ))}
    </ol>
  )
}

export function KsaDeriver({ project, update, memory, guidance, after, outlineHref }: Props & WalkProps) {
  const lines = outline(project)
  const done = (item: Item) => isDone(project, 'ksas', item)
  const pending = ksaReviews(project)
  const walk = useWalk(lines.map((l) => l.item), (i) => done(i) && !pending.some((r) => r.link.to === i.id), memory)
  const { at, heading: title } = walk
  const [draft, setDraft] = useState(memory.draft ?? { type: 'K', text: '' })
  const { text } = draft
  const type = draft.type as KsaType
  const write = (change: Partial<typeof draft>) => setDraft((d) => (memory.draft = { ...d, ...change }))
  const [picked, setPicked] = useState('')
  const [note, showNote] = useState('')
  /** The added space makes a screen reader say the same message twice. */
  const setNote = (text: string) => showNote((was) => (text && was === text ? `${text}\u00a0` : text))
  const radios = useId()
  const heading = useRef<HTMLHeadingElement>(null)
  const field = useRef<HTMLInputElement>(null)
  const reuse = useRef<HTMLSelectElement>(null)

  const removed = pending.filter((r) => r.now === null)
  const line = lines[at]

  const review = (r: Review) => {
    update((p) => markReviewed(p, r))
    heading.current?.focus()
  }

  const orphans = removed.length > 0 && (
    <section className="ksa-orphans" aria-label="KSAs whose line was removed">
      {removed.map((r) => (
        <div key={r.item.id + r.link.to}>
          <p className="ksa-label">{ksaLabel(r.item)}</p>
          <KsaReview review={r} onDone={() => review(r)} />
        </div>
      ))}
    </section>
  )
  if (!line) {
    return (
      <>
        {orphans && <div className="ask">{orphans}</div>}
        <Empty href={outlineHref}>Write the outline first. Its lines will then show here one at a time.</Empty>
      </>
    )
  }

  const lineId = line.item.id
  const above: OutlineLine[] = []
  for (let id = line.item.parent; id; id = find(project, id)?.parent) {
    const parent = lines.find((l) => l.item.id === id)
    if (parent) above.unshift(parent)
  }
  const here = ksasFor(project, lineId)
  const others = ksas(project).filter((k) => !here.includes(k))
  const reusable = others.some((k) => k.id === picked) ? picked : ''

  const go = (n: number) => {
    walk.go(n)
    setNote('')
  }
  const look = () => update((p) => markLooked(p, 'ksas', line.item), { quiet: true })
  const jump = (n: number) => {
    if (n === at) return
    look()
    go(n)
  }
  const counts = lines.map((l) => ksasFor(project, l.item.id).length)
  const entries = lines.map((l, i) => {
    const flagged = pending.some((r) => r.link.to === l.item.id)
    const n = counts[i]!
    return {
      id: l.item.id,
      text: `${l.path} ${textOf(l.item)}${n > 0 ? ` (${count(n)}${flagged ? ', needs review' : ''})` : ''}`,
      done: done(l.item),
      flagged,
    }
  })
  const add = (e: FormEvent) => {
    e.preventDefault()
    field.current?.focus()
    if (!bareKsa(text)) return
    const next = addKsa(project, lineId, type, text)
    setNote(
      next.items.length > project.items.length ? 'Added.'
        : ksasFor(next, lineId).length > here.length ? 'You already had this one, so this line now uses it too.'
          : 'This line already has that one.',
    )
    update((p) => addKsa(p, lineId, type, text))
    write({ text: '' })
  }

  return (
    <Walker
      noun="Line"
      doneWord="looked at"
      entries={entries}
      walk={{ at, go, heading: title }}
      title={`${line.path} ${textOf(line.item)}`}
      above={above.map((l) => <p key={l.item.id}>{l.path} {textOf(l.item)}</p>)}
      onLeave={look}
      after={after}
      guidance={guidance}
      side={<LineList lines={lines} entries={entries} counts={counts} at={at} onGo={jump} />}
    >
      {orphans}

      <section className="ksa-here">
        <h3 ref={heading} tabIndex={-1}>Knowledge, skills and abilities (KSAs)</h3>
        {here.length === 0 && <p className="muted">None on this line. That’s normal, many lines don’t need one.</p>}
        <ul className="ksa-rows">
          {here.map((k) => {
            const changed = pending.find((r) => r.item.id === k.id && r.link.to === lineId)
            return (
              <li key={k.id}>
                <div className="ksa-row">
                  <p className="ksa-label">{ksaLabel(k)}</p>
                  <button
                    type="button"
                    className="quiet danger"
                    onClick={() => {
                      update((p) => unlink(p, k.id, REQUIRED_BY, lineId))
                      setNote('Removed from this line. The KSA is still in your list.')
                      heading.current?.focus()
                    }}
                  >
                    Remove from this line<span className="visually-hidden">: {ksaLabel(k)}</span>
                  </button>
                </div>
                {changed && <KsaReview review={changed} path={line.path} onDone={() => review(changed)} />}
              </li>
            )
          })}
        </ul>
        <p className="ksa-note muted small" role="status">{note}</p>
      </section>

      <form className="ksa-add" onSubmit={add}>
        <h3>Add a KSA</h3>
        <fieldset>
          <legend className="visually-hidden">Type</legend>
          {TYPES.map((t) => (
            <label key={t.type}>
              <input type="radio" name={radios} checked={type === t.type} onChange={() => write({ type: t.type })} />
              {t.one}
            </label>
          ))}
        </fieldset>
        <div className="ksa-entry">
          <label>
            <span>{prefix(type)}</span>
            <input ref={field} value={text} onChange={(e) => write({ text: e.target.value })} autoComplete="off" />
          </label>
          <button className="button">Add</button>
        </div>
      </form>

      {others.length > 0 && (
        <div className="ksa-entry">
          <label>
            <span>Or use one you already have</span>
            <select ref={reuse} value={reusable} onChange={(e) => setPicked(e.target.value)}>
              <option value="">Choose a KSA</option>
              {TYPES.map((t) => {
                const group = others.filter((k) => k.values.type === t.type)
                return group.length > 0 && (
                  <optgroup key={t.type} label={t.many}>
                    {group.map((k) => <option key={k.id} value={k.id}>{ksaLabel(k)}</option>)}
                  </optgroup>
                )
              })}
            </select>
          </label>
          <button
            type="button"
            className="button"
            disabled={!reusable}
            onClick={() => {
              update((p) => link(p, reusable, REQUIRED_BY, lineId))
              setNote('Added.')
              const next = others.length > 1 ? reuse.current : heading.current
              next?.focus()
            }}
          >
            Use it
          </button>
        </div>
      )}
    </Walker>
  )
}

export function KsaList({ project, update, readBack }: Props & { readBack?: string | undefined }) {
  const lines = outline(project)
  const all = ksas(project)
  const pending = ksaReviews(project)
  const summary = useRef<HTMLParagraphElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const retyped = useRef('')

  // A new type moves the row to another group, which would drop the keyboard's place.
  useEffect(() => {
    if (!retyped.current) return
    list.current?.querySelector<HTMLSelectElement>(`#type-${CSS.escape(retyped.current)}`)?.focus()
    retyped.current = ''
  })

  const sameAs = (k: Item) =>
    bareKsa(k.values.text ?? '')
      ? all.filter((x) => x.id !== k.id && ksaLabel(x).toLowerCase() === ksaLabel(k).toLowerCase())
      : []
  const focusRow = (e: MouseEvent<HTMLButtonElement>) => e.currentTarget.closest('li')?.focus()

  return (
    <div className="ksa" ref={list}>
      <p ref={summary} tabIndex={-1} role="status" className="muted">
        {all.length === 0 ? 'No KSAs yet. Add them to the outline lines that need them.' : `${count(all.length)} in this project.`}
        {all.some((k) => sameAs(k).length > 0) && ' Some look the same and can be merged.'}
      </p>
      {TYPES.map(({ type, many }) => {
        const group = all.filter((k) => k.values.type === type)
        return group.length > 0 && (
          <section key={type}>
            <h2>{type}: {many} ({group.length})</h2>
            <ul className="ksa-rows">
              {group.map((k) => {
                const text = k.values.text ?? ''
                const same = sameAs(k)
                const needs = lines.filter((l) => k.links.some((x) => x.field === REQUIRED_BY && x.to === l.item.id))
                return (
                  <li key={k.id} tabIndex={-1}>
                    <div className="ksa-edit">
                      <label className="ksa-text">
                        <span>{prefix(type)}</span>
                        <textarea
                          id={`ksa-${k.id}`}
                          rows={1}
                          value={text}
                          onChange={(e) => update((p) => setValue(p, k.id, 'text', e.target.value.replace(/\s*\n\s*/g, ' ')))}
                          onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
                          onBlur={() => bareKsa(text) !== text && update((p) => setValue(p, k.id, 'text', bareKsa(text)))}
                        />
                      </label>
                      <label>
                        <span>Type</span>
                        <select
                          id={`type-${k.id}`}
                          value={type}
                          onChange={(e) => {
                            retyped.current = k.id
                            update((p) => setValue(p, k.id, 'type', e.target.value))
                          }}
                        >
                          {TYPES.map((t) => <option key={t.type} value={t.type}>{t.one}</option>)}
                        </select>
                      </label>
                      <button
                        type="button"
                        className="quiet danger"
                        onClick={(e) => {
                          const li = e.currentTarget.closest('li')
                          const next = li?.nextElementSibling ?? li?.previousElementSibling ?? summary.current
                          if (next instanceof HTMLElement) next.focus()
                          update((p) => removeItem(p, k.id))
                        }}
                      >
                        Remove<span className="visually-hidden"> {ksaLabel(k)}</span>
                      </button>
                    </div>
                    {readBack && type !== 'K' && bareKsa(text) && (
                      <p className="muted">{readBack.replace('{text}', () => bareKsa(text))}</p>
                    )}
                    {same.length > 0 && (
                      <div className="ksa-same">
                        <p>This looks the same as another KSA in the list.</p>
                        <button
                          type="button"
                          className="button"
                          onClick={(e) => {
                            focusRow(e)
                            update((p) => same.reduce((q, x) => mergeKsa(q, k.id, x.id), p))
                          }}
                        >
                          Merge them<span className="visually-hidden"> into {ksaLabel(k)}</span>
                        </button>
                      </div>
                    )}
                    {pending.filter((r) => r.item.id === k.id).map((r) => (
                      <KsaReview
                        key={r.link.to}
                        review={r}
                        path={lines.find((l) => l.item.id === r.link.to)?.path}
                        onDone={(e) => {
                          focusRow(e)
                          update((p) => markReviewed(p, r))
                        }}
                      />
                    ))}
                    {needs.length === 0 ? (
                      <p className="muted small">No outline line needs this KSA now.</p>
                    ) : (
                      <details className="ksa-needs small">
                        <summary>Needed by {needs.length} line{needs.length === 1 ? '' : 's'}</summary>
                        <ul>{needs.map((l) => <li key={l.item.id}>{l.path} {textOf(l.item)}</li>)}</ul>
                      </details>
                    )}
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
