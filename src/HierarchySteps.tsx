import { useId, useState } from 'react'
import { allBefore, bottomUp, decide, enteringOf, members, nameOf, needs, setNeedsFirst } from './hierarchy'
import { HierarchyDrawing } from './HierarchyDrawing'
import { ENTERING, find, markReviewed, NEEDS_FIRST, reviews, setValue, single, type Entering, type Item, type Project } from './model'
import type { FieldDef, Section } from './pack'
import { ReviewNote } from './ReviewNote'
import { WalkerNav } from './WalkerNav'
import './hierarchy.css'

type Props = { project: Project; update: (fn: (p: Project) => Project) => void }

/** The entry being looked at. One that has gone gives way to whatever now sits in its place. */
function useWalk(items: Item[]) {
  const [current, setCurrent] = useState({ id: '', at: 0 })
  const found = items.findIndex((i) => i.id === current.id)
  const at = found < 0 ? Math.min(current.at, items.length - 1) : found
  return { at, item: items[at], go: (n: number) => setCurrent({ id: items[n]!.id, at: n }) }
}

const EMPTY = <p>Write the outline first. Its tasks and their KSAs will then show here.</p>

/** What must be learned before each task and KSA. */
export function Relationships({ project, update }: Props) {
  const items = members(project)
  const { at, item, go } = useWalk(items)
  if (!item) return EMPTY

  const map = needs(project)
  const pending = reviews(project).filter((r) => r.link.field === NEEDS_FIRST)
  const others = items.filter((i) => i.kind === item.kind && i.id !== item.id)
  const chosen = item.links.filter((l) => l.field === NEEDS_FIRST).map((l) => l.to)
  const fromLines = item.kind === 'task' ? map.get(item.id)!.map((id) => find(project, id)!).filter((i) => i.kind === 'ksa') : []

  return (
    <div className="walker">
      <WalkerNav
        noun="box"
        at={at}
        onGo={go}
        options={items.map((i) => ({
          id: i.id,
          text: nameOf(i) + (pending.some((r) => r.item.id === i.id) ? ' (needs review)' : ''),
        }))}
      />
      <div role="status">
        <p className="muted small">Box {at + 1} of {items.length}</p>
        <h2>{nameOf(item)}</h2>
      </div>
      {pending.filter((r) => r.item.id === item.id).map((r) => (
        <ReviewNote
          key={r.link.to}
          review={r}
          subject="Something learned before this"
          gone={`“${r.was}” came before this and is no longer in the hierarchy.`}
          about={nameOf(item)}
          onDone={() => update((p) => markReviewed(p, r))}
        />
      ))}
      {others.length === 0 ? (
        <p className="muted">There is no other {item.kind === 'task' ? 'task' : 'KSA'} to compare it with.</p>
      ) : (
        <fieldset className="walker-choices">
          <legend>Which {item.kind === 'task' ? 'tasks' : 'KSAs'} must be learned before this one?</legend>
          {others.map((o) => {
            const loop = allBefore(map, o.id).has(item.id)
            return (
              <label key={o.id}>
                <input
                  type="checkbox"
                  checked={chosen.includes(o.id)}
                  disabled={loop && !chosen.includes(o.id)}
                  onChange={(e) => update((p) => setNeedsFirst(p, item.id, o.id, e.target.checked))}
                />
                <span>{nameOf(o)}{loop && <span className="muted"> (comes after this one)</span>}</span>
              </label>
            )
          })}
        </fieldset>
      )}
      {fromLines.length > 0 && (
        <p className="muted small">Already under it, because its lines need them: {fromLines.map(nameOf).join('; ')}</p>
      )}
      <HierarchyDrawing project={project} current={item.id} onPick={(id) => go(items.findIndex((i) => i.id === id))} />
    </div>
  )
}

const ANSWERS: Entering[] = ['yes', 'partly', 'no']

/** Whether entering students already have each task and KSA. `basis` is the T-Pop's questions, and where they are. */
export function Prerequisites({ section, project, update, basis, from }: Props & {
  section: Extract<Section, { type: 'prerequisites' }>
  basis: FieldDef[]
  from: { href: string; title: string } | undefined
}) {
  const items = bottomUp(project)
  const { at, item, go } = useWalk(items)
  const radios = useId()
  const note = useId()
  if (!item) return EMPTY

  const pending = reviews(project).filter((r) => r.link.field === ENTERING)
  const tpop = single(project, 'tpop')
  const answers = basis.filter((f) => tpop?.values[f.id]?.trim())
  const answer = enteringOf(item)
  const decided = items.filter(enteringOf).length

  return (
    <div className="walker">
      {pending.filter((r) => r.item === tpop).map((r) => (
        <ReviewNote
          key={r.link.part}
          review={r}
          subject={`Since you began deciding, an answer changed. “${basis.find((f) => f.id === r.link.part)?.label ?? r.link.part}”`}
          about={basis.find((f) => f.id === r.link.part)?.label ?? r.link.part!}
          onDone={() => update((p) => markReviewed(p, r))}
        />
      ))}
      <WalkerNav
        noun="box"
        at={at}
        onGo={go}
        options={items.map((i) => ({
          id: i.id,
          text: nameOf(i)
            + (pending.some((r) => r.item.id === i.id) ? ' (needs review)' : enteringOf(i) ? '' : ' (not decided)'),
        }))}
      />
      <div role="status">
        <p className="muted small">Box {at + 1} of {items.length}, from the bottom up. {decided} decided.</p>
        <h2>{nameOf(item)}</h2>
      </div>
      {pending.filter((r) => r.item.id === item.id).map((r) => (
        <ReviewNote key="self" review={r} subject="When you decided, this" about={nameOf(item)} onDone={() => update((p) => markReviewed(p, r))} />
      ))}
      <fieldset className="walker-choices">
        <legend>{section.question}</legend>
        {ANSWERS.map((a) => (
          <label key={a}>
            <input
              type="radio"
              name={radios}
              checked={answer === a}
              onChange={() => update((p) => decide(p, item.id, a, basis.map((f) => f.id)))}
            />
            <span>{section[a]}</span>
          </label>
        ))}
      </fieldset>
      {answer === 'partly' && (
        <div className="field">
          <label htmlFor={note}>{section.note}</label>
          <textarea
            id={note}
            value={item.values.enteringNote ?? ''}
            onChange={(e) => update((p) => setValue(p, item.id, 'enteringNote', e.target.value))}
          />
        </div>
      )}
      {answers.length > 0 ? (
        <details className="walker-basis">
          <summary>Your answers{from && `: ${from.title}`}</summary>
          <dl>
            {answers.map((f) => (
              <div key={f.id}>
                <dt>{f.label}</dt>
                <dd>{tpop!.values[f.id]}</dd>
              </div>
            ))}
          </dl>
        </details>
      ) : from && (
        <p>These decisions rest on <a href={from.href}>{from.title}</a>, which has no answers yet.</p>
      )}
      <HierarchyDrawing project={project} line={section.labels} current={item.id} onPick={(id) => go(items.findIndex((i) => i.id === id))} />
    </div>
  )
}
