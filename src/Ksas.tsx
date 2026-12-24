import { type FormEvent, type MouseEvent, useEffect, useId, useRef, useState } from 'react'
import {
  ABOUT, addKsa, bareKsa, find, type Item, type KsaType, ksaLabel, ksas, ksasFor, markReviewed, NEEDS_FIRST, OBJECTIVE, outline, type OutlineLine,
  type Project, removeItem, REQUIRED_BY, type Review, reviews, sameLink, setValue, unlink,
} from './model'
import { Icon, ICONS } from './Icon'
import { Type } from './KsaType'
import { isDone, markLooked } from './progress'
import { ReviewNote } from './ReviewNote'
import type { Update } from './useProject'
import { Empty, EntryList, useWalk, Walker, type WalkProps } from './Walker'
import './ksas.css'

type Props = { project: Project; update: Update }

const TYPES: { type: KsaType; one: string; many: string }[] = [
  { type: 'K', one: 'Knowledge', many: 'Knowledge' },
  { type: 'S', one: 'Skill', many: 'Skills' },
  { type: 'A', one: 'Ability', many: 'Abilities' },
]

const prefix = (type: string | undefined) => (type === 'K' ? 'Know' : 'Know how to')
const textOf = (item: Item) => item.values.text?.trim() || '(no text yet)'
const Label = ({ ksa }: { ksa: Item }) => (
  <p className="ksa-label"><Type type={ksa.values.type} /> <span>{prefix(ksa.values.type)} {bareKsa(ksa.values.text ?? '')}</span></p>
)
const count = (n: number) => `${n} KSA${n === 1 ? '' : 's'}`

function ksaReviews(p: Project): Review[] {
  return reviews(p).filter((r) => r.item.kind === 'ksa' && r.link.field === REQUIRED_BY)
}

/** Folds `drop` into `keep`: its links move over, and whatever linked to it links to `keep`. */
export function mergeKsa(p: Project, keep: string, drop: string): Project {
  const dropped = find(p, drop)
  if (!dropped || !find(p, keep) || keep === drop) return p
  // One KSA has one objective, one test and one practice. A second keeps its link to what is gone, so it is shown, not lost.
  const about = (i: Item, id: string) => i.links.some((l) => (l.field === OBJECTIVE || l.field === ABOUT) && l.to === id)
  const spoken = new Set(p.items.filter((i) => about(i, keep)).map((i) => i.kind))
  const items = p.items.filter((i) => i.id !== drop).map((i) => {
    const kept = i.id === keep
    const links = (kept ? [...i.links, ...dropped.links] : i.links)
      .map((l) => (l.to === drop && !(spoken.has(i.kind) && (l.field === OBJECTIVE || l.field === ABOUT)) ? { ...l, to: keep } : l))
      .filter((l) => l.field !== NEEDS_FIRST || l.to !== i.id)
    return {
      ...i,
      ...(i.parent === drop && { parent: keep }), // the lines of its own task analysis
      values: kept ? { ...dropped.values, ...i.values } : i.values, // a decision made on only one of them stays
      links: links.filter((l, n) => links.findIndex((x) => sameLink(x, l)) === n),
    }
  })
  return { ...p, items }
}

function KsaReview({ review, path, onDone }: {
  review: Review
  /** Not given where the line itself is shown. */
  path?: string | undefined
  onDone: (e: MouseEvent<HTMLButtonElement>) => void
}) {
  return (
    <ReviewNote
      review={review}
      subject={path ? `Line ${path}` : 'This line'}
      shown={!path}
      gone={`This outline line was removed: “${review.was || '(no text)'}”.`}
      about={ksaLabel(review.item)}
      onDone={onDone}
    />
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
  const [note, showNote] = useState('')
  /** The added space makes a screen reader say the same message twice. */
  const setNote = (text: string) => showNote((was) => (text && was === text ? `${text}\u00a0` : text))
  const ids = useId()
  const heading = useRef<HTMLHeadingElement>(null)
  const field = useRef<HTMLInputElement>(null)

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
          <Label ksa={r.item} />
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
  const reusable = ksas(project).filter((k) => k.values.type === type && !here.includes(k))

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
  const needs = lines.map((l) => ksasFor(project, l.item.id))
  const entries = lines.map((l, i) => {
    const flagged = pending.some((r) => r.link.to === l.item.id)
    const n = needs[i]!.length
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
      title={textOf(line.item)}
      above={above.map((l) => <p key={l.item.id}>{l.path} {textOf(l.item)}</p>)}
      onLeave={look}
      after={after}
      guidance={guidance}
      side={(
        <EntryList
          label="Lines"
          doneWord="looked at"
          rows={lines.map((l, i) => ({ ...entries[i]!, label: textOf(l.item), number: `${l.number}.`, depth: l.depth, note: needs[i]!.length > 0 && (
            <>
              <span className="ksa-types" aria-hidden="true">{needs[i]!.map((k) => <Type key={k.id} type={k.values.type} />)}</span>
              <span className="visually-hidden">{count(needs[i]!.length)}</span>
            </>
          ) }))}
          at={at}
          onGo={jump}
        />
      )}
    >
      {orphans}

      <section className="ksa-here">
        <h3 ref={heading} tabIndex={-1}>Knowledge, skills and abilities (KSAs)</h3>
        {here.length === 0 && <p>None on this line. That’s normal, many lines don’t need one.</p>}
        <ul className="ksa-rows">
          {here.map((k) => {
            const changed = pending.find((r) => r.item.id === k.id && r.link.to === lineId)
            return (
              <li key={k.id}>
                <div className="ksa-row">
                  <Label ksa={k} />
                  <button
                    type="button"
                    className="ksa-remove"
                    title="Remove from this line"
                    onClick={() => {
                      update((p) => unlink(p, k.id, REQUIRED_BY, lineId))
                      setNote('Removed from this line. The KSA is still in your list.')
                      heading.current?.focus()
                    }}
                  >
                    <Icon d={ICONS.close} /><span className="visually-hidden">Remove from this line: {ksaLabel(k)}</span>
                  </button>
                </div>
                {changed && <KsaReview review={changed} onDone={() => review(changed)} />}
              </li>
            )
          })}
        </ul>
      </section>

      <form className="ksa-add" onSubmit={add}>
        <fieldset>
          <legend className="visually-hidden">Type of KSA to add</legend>
          {TYPES.map((t) => (
            // A mouse goes on to the box to type in. The arrow keys, whose clicks have no detail, stay to choose,
            // and a finger's press would open the keyboard and move the page.
            <label key={t.type}>
              <input type="radio" name={`${ids}type`} checked={type === t.type} onChange={() => write({ type: t.type })} onClick={(e) => e.detail > 0 && !window.matchMedia?.('(pointer: coarse)').matches && field.current?.focus()} />
              <span aria-hidden="true"><Type type={t.type} /></span> {t.one}
            </label>
          ))}
        </fieldset>
        <div className="ksa-entry">
          <label>
            <span>{prefix(type)}</span>
            <input ref={field} value={text} list={`${ids}reuse`} onChange={(e) => write({ text: e.target.value })} autoComplete="off" />
          </label>
          <button className="button">Add</button>
        </div>
        <datalist id={`${ids}reuse`}>{reusable.map((k) => <option key={k.id} value={bareKsa(k.values.text ?? '')} />)}</datalist>
        <p className="muted" role="status">{note}</p>
        {!note && reusable.length > 0 && <p className="muted">Ones you already have show up as you type.</p>}
      </form>
    </Walker>
  )
}

export function KsaList({ project, update }: Props) {
  const lines = outline(project)
  const all = ksas(project)
  const pending = ksaReviews(project)
  const summary = useRef<HTMLParagraphElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const retyped = useRef('')
  const [open, setOpen] = useState<string[]>([])
  // The line whose tools show on a narrow screen. A press changes it only when it ends:
  // tools that come or go while the button is down would move what is being clicked.
  const [used, setUsed] = useState('')

  const rowOf = (id: string) => list.current?.querySelector(`#ksa-${CSS.escape(id)}`)?.closest('li')

  // A new type moves the row to another group, which would drop the keyboard's place.
  useEffect(() => {
    if (!retyped.current) return
    rowOf(retyped.current)?.querySelector('select')?.focus()
    retyped.current = ''
  })

  /** Every KSA that reads like this one, itself included. */
  const alike = (k: Item) =>
    bareKsa(k.values.text ?? '') ? all.filter((x) => ksaLabel(x).toLowerCase() === ksaLabel(k).toLowerCase()) : [k]
  const mergeable = all.some((k) => alike(k).length > 1)

  const remove = (id: string) => {
    const rows = [...list.current!.querySelectorAll<HTMLElement>('.ksa-rows > li')]
    const at = rows.indexOf(rowOf(id)!)
    ;(rows[at + 1] ?? rows[at - 1] ?? summary.current)?.focus()
    update((p) => removeItem(p, id))
  }

  return (
    <div className="ksa" ref={list}>
      <p ref={summary} tabIndex={-1} role="status" className={all.length > 0 && !mergeable ? 'visually-hidden' : 'muted'}>
        {all.length === 0
          ? 'No KSAs yet. Add them to the outline lines that need them.'
          : <span className="visually-hidden">{count(all.length)} in this project. </span>}
        {mergeable && 'Some look the same and can be merged.'}
      </p>
      {TYPES.map(({ type, many }) => {
        const group = all.filter((k) => k.values.type === type)
        return group.length > 0 && (
          <section key={type}>
            <h2><Type type={type} /> {many} <span className="ksa-count">{group.length}</span></h2>
            <ul className="ksa-rows">
              {group.map((k) => {
                const text = k.values.text ?? ''
                const same = alike(k)
                const kept = same[0]!
                const needs = lines.filter((l) => k.links.some((x) => x.field === REQUIRED_BY && x.to === l.item.id))
                const opens = bareKsa(text) !== '' && needs.length > 0
                const isOpen = opens && open.includes(k.id)
                return (
                  <li
                    key={k.id}
                    tabIndex={-1}
                    data-used={used === k.id || undefined}
                    onFocus={(e) => !e.currentTarget.matches(':active') && setUsed(k.id)}
                    onClickCapture={() => setUsed(k.id)}
                    onKeyDownCapture={() => setUsed(k.id)} // a press that ended off the line made no click
                  >
                    <div className="ksa-line">
                      <label className="ksa-text" data-type={type} data-text={text}>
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
                      <div className="ksa-tools">
                        <select
                          id={`type-${k.id}`}
                          aria-label="Type"
                          value={type}
                          onChange={(e) => {
                            retyped.current = k.id
                            update((p) => setValue(p, k.id, 'type', e.target.value))
                          }}
                        >
                          {TYPES.map((t) => <option key={t.type} value={t.type}>{t.one}</option>)}
                        </select>
                        <button type="button" className="quiet danger" onClick={() => remove(k.id)}>
                          Remove<span className="visually-hidden"> {ksaLabel(k)}</span>
                        </button>
                        {opens ? (
                          <button
                            type="button"
                            className="quiet ksa-uses"
                            title="Lines that need this KSA"
                            aria-expanded={isOpen}
                            onClick={() => setOpen((ids) => (isOpen ? ids.filter((id) => id !== k.id) : [...ids, k.id]))}
                          >
                            {needs.length} line{needs.length === 1 ? '' : 's'}
                            <Icon d={ICONS.down} /><span className="visually-hidden"> for {ksaLabel(k)}</span>
                          </button>
                        ) : (
                          <span className="quiet ksa-uses">
                            {!bareKsa(text) && <><i className="todo" /><span className="visually-hidden">Not written yet</span></>}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="ksa-under">
                      {same.length > 1 && same.at(-1) === k && (
                        <div className="ksa-same">
                          <p>This looks the same as another KSA in the list.</p>
                          <button
                            type="button"
                            className="button"
                            onClick={() => {
                              rowOf(kept.id)?.focus()
                              update((p) => same.reduce((q, x) => mergeKsa(q, kept.id, x.id), p))
                            }}
                          >
                            Merge them<span className="visually-hidden"> into {ksaLabel(kept)}</span>
                          </button>
                        </div>
                      )}
                      {pending.filter((r) => r.item.id === k.id).map((r) => (
                        <KsaReview
                          key={r.link.to}
                          review={r}
                          path={lines.find((l) => l.item.id === r.link.to)?.path}
                          onDone={(e) => {
                            e.currentTarget.closest('li')?.focus()
                            update((p) => markReviewed(p, r))
                          }}
                        />
                      ))}
                      {needs.length === 0 && <p className="muted">No outline line needs this KSA now.</p>}
                      {isOpen && <ul>{needs.map((l) => <li key={l.item.id}>{l.path} {textOf(l.item)}</li>)}</ul>}
                    </div>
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
