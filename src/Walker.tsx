import { type CSSProperties, type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import { Icon, ICONS } from './Icon'
import type { Item } from './model'
import './walker.css'

/** What a section remembers while the app is open, so leaving it loses nothing. */
export type Memory = { place?: { id: string; at: number }; draft?: { type: string; text: string } }

/** What the shell gives every section that is gone through one entry at a time. */
export type WalkProps = {
  memory: Memory
  guidance?: ReactNode
  /** The page after this section, offered once the last entry is reached. */
  after?: { href: string; title: string; section: unknown } | undefined
  /** Where the outline is written, for when there is nothing to go through yet. */
  outlineHref?: string | undefined
}

/** The entry being looked at: where it was left, or the first with something to do. One that has gone gives way to whatever now sits in its place. */
export function useWalk(items: Item[], settled: (item: Item) => boolean, memory: Memory) {
  const heading = useRef<HTMLHeadingElement>(null)
  const [place, setPlace] = useState(() => {
    const first = Math.max(0, items.findIndex((i) => !settled(i)))
    return memory.place ?? { id: items[first]?.id ?? '', at: first }
  })
  const found = items.findIndex((i) => i.id === place.id)
  const at = found < 0 ? Math.min(place.at, items.length - 1) : found
  const go = (n: number) => setPlace((memory.place = { id: items[n]!.id, at: n }))
  return { at, item: items[at], go, heading }
}

export type Entry = { id: string; text: string; done: boolean; flagged: boolean }

export function Empty({ href, label = 'Write the outline', children }: { href: string | undefined; label?: string | undefined; children: string }) {
  return (
    <div className="ask">
      <p>{children}</p>
      {href && <p><a className="primary" href={href}>{label}</a></p>}
    </div>
  )
}

export type Row = Entry & { label: string; number: string; depth?: number; note?: string | false }

/** Every entry, as a list to jump around in. One stop for the keyboard, with the arrow keys inside it. */
export function EntryList({ label, doneWord, rows, at, onGo }: {
  label: string
  doneWord: string
  rows: Row[]
  at: number
  onGo: (n: number) => void
}) {
  const list = useRef<HTMLOListElement>(null)
  // In braces: newer browsers return a promise here, which React would take for a cleanup.
  useEffect(() => { list.current?.children[at]?.scrollIntoView?.({ block: 'nearest' }) }, [at])
  const onKeyDown = (e: KeyboardEvent, i: number) => {
    const to = e.key === 'ArrowDown' ? i + 1 : e.key === 'ArrowUp' ? i - 1 : -1
    if (!rows[to]) return
    e.preventDefault()
    onGo(to)
    list.current!.children[to]!.querySelector('button')!.focus()
  }
  return (
    <ol className="walk-lines" aria-label={label} ref={list}>
      {rows.map((r, i) => (
        <li key={r.id} data-task={r.depth === 0 || undefined} style={{ '--depth': Math.min(r.depth ?? 0, 4) } as CSSProperties}>
          <button
            type="button"
            tabIndex={i === at ? 0 : -1}
            aria-current={i === at || undefined}
            onClick={() => onGo(i)}
            onKeyDown={(e) => onKeyDown(e, i)}
          >
            <span className="number">{r.number}</span>
            <span>{r.label}</span>
            <span className={r.flagged ? 'state is-flagged' : 'state'}>
              {r.note}
              {r.flagged
                ? <><Icon d={ICONS.flag} /><span className="visually-hidden">needs review</span></>
                : r.done && <><Icon d={ICONS.check} /><span className="visually-hidden">{doneWord}</span></>}
            </span>
          </button>
        </li>
      ))}
    </ol>
  )
}

const MOST_TICKS = 40

/** A question about one entry at a time, with `side` as the map of all of them. */
export function Walker({ noun, doneWord, entries, walk, title, above, onLeave, after, guidance, side, children }: {
  noun: string
  doneWord: string
  entries: Entry[]
  walk: { at: number; go: (n: number) => void; heading: React.RefObject<HTMLHeadingElement | null> }
  title: string
  above?: ReactNode
  /** Called for the entry being left. */
  onLeave?: () => void
  after?: WalkProps['after']
  guidance?: ReactNode
  side: ReactNode
  children: ReactNode
}) {
  const { at, heading } = walk
  const go = (n: number) => {
    if (!entries[n] || n === at) return
    onLeave?.()
    walk.go(n)
  }

  // "Next" becomes a link at the last entry, which would drop the keyboard's place.
  const before = useRef(at)
  const where = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (before.current === at) return
    before.current = at
    if (document.activeElement === document.body) heading.current?.focus()
    where.current?.scrollIntoView?.({ block: 'nearest' })
  }, [at, heading])

  const done = entries.filter((e) => e.done).length
  const last = at === entries.length - 1
  const open = entries.findIndex((e, i) => i !== at && (!e.done || e.flagged))
  const here = entries[at]!
  const one = noun.replace(/[A-Z][a-z]+/g, (word) => word.toLowerCase()) // KSA stays as it is
  return (
    <>
      <div className="walk-progress">
        <p>{done} of {entries.length} {doneWord}</p>
        <span className="walk-ticks" aria-hidden="true">
          {entries.length > MOST_TICKS
            ? <><i className="is-done" style={{ flex: done }} /><i style={{ flex: entries.length - done }} /></>
            : entries.map((e, i) => <i key={e.id} className={`${i === at ? 'is-now ' : ''}${e.flagged ? 'is-flagged' : e.done ? 'is-done' : ''}`} />)}
        </span>
      </div>
      <div className="ask">
        <div className="walk-where" ref={where}>
          <p role="status">{noun} {at + 1} of {entries.length}<span className="visually-hidden">: {title}</span></p>
          <select aria-label={`Go to ${one}`} value={entries[at]!.id} onChange={(e) => go(entries.findIndex((o) => o.id === e.target.value))}>
            {entries.map((o) => <option key={o.id} value={o.id}>{o.text}</option>)}
          </select>
        </div>
        <div className="walk-title">
          {above}
          <h2 ref={heading} tabIndex={-1}>{title}</h2>
        </div>
        {children}
        <div className="walk-go">
          {/* Keyed apart, so pressing Enter again at the last entry can't jump back to an earlier one. */}
          {!last ? <button key="next" type="button" className="primary" onClick={() => go(at + 1)}>Next {one}</button>
            : open >= 0 && <button key="open" type="button" className="primary" onClick={() => go(open)}>Go to an unfinished {one}</button>}
          {last && after && (
            <a className={open < 0 && (here.done || onLeave) && !here.flagged ? 'primary' : 'button'} href={after.href} onClick={onLeave}>
              Next: {after.section ? after.title : 'finished page'}
            </a>
          )}
          {/* aria-disabled, not disabled: a button that goes disabled under the keyboard loses focus. */}
          <button type="button" className="button" aria-disabled={at === 0} onClick={() => go(at - 1)}>Previous</button>
        </div>
        {guidance}
      </div>
      <div className="walk-side">{side}</div>
    </>
  )
}
