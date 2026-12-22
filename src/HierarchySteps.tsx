import { useId, useState } from 'react'
import { allBefore, bottomUp, decide, enteringOf, members, nameOf, needs, setNeedsFirst } from './hierarchy'
import { HierarchyDrawing } from './HierarchyDrawing'
import { TiledName } from './KsaType'
import { ENTERING, find, markReviewed, NEEDS_FIRST, reviews, setValue, single, type Entering, type Item, type Project, type Review } from './model'
import type { FieldDef, LineLabels, Section } from './pack'
import { isDone, lacksNote, markLooked } from './progress'
import { ReviewNote } from './ReviewNote'
import type { Update } from './useProject'
import { Empty, useWalk, Walker, type WalkProps } from './Walker'
import './hierarchy.css'

type Props = WalkProps & { project: Project; update: Update }

const NOTHING = 'Write the outline first. Its tasks and their KSAs will then show here.'

/** The drawing as the map of the walk. Picking a box brings its question into view. */
function DrawingMap({ project, line, item, items, flagged, onPick }: {
  project: Project
  line?: LineLabels
  item: Item
  items: Item[]
  flagged: Set<string>
  onPick: (n: number) => void
}) {
  const key: [string, string][] = [
    ...(line ? [['is-known', line.below], ['is-partly', line.partly]] as [string, string][] : []),
    ...(flagged.size > 0 ? [['is-flagged', 'Needs review']] as [string, string][] : []),
  ]
  return (
    <>
      <HierarchyDrawing
        project={project}
        line={line}
        current={item.id}
        flagged={flagged}
        onPick={(id) => onPick(items.findIndex((i) => i.id === id))}
      />
      {key.length > 0 && (
        <p className="hierarchy-key" aria-hidden="true">
          {key.map(([name, text]) => <span key={name}><i className={name} />{text.charAt(0).toUpperCase() + text.slice(1)}</span>)}
        </p>
      )}
    </>
  )
}

/** What must be learned before each task and KSA. */
export function Relationships({ project, update, memory, guidance, after, outlineHref }: Props) {
  const items = members(project)
  const done = (i: Item) => isDone(project, 'relationships', i)
  const pending = reviews(project).filter((r) => r.link.field === NEEDS_FIRST)
  const flagged = new Set(pending.map((r) => r.item.id))
  const walk = useWalk(items, (i) => done(i) && !flagged.has(i.id), memory)
  const { item, go, heading } = walk
  if (!item) return <Empty href={outlineHref}>{NOTHING}</Empty>

  const map = needs(project)
  const others = items.filter((i) => i.kind === item.kind && i.id !== item.id)
  const chosen = item.links.filter((l) => l.field === NEEDS_FIRST).map((l) => l.to)
  const fromLines = item.kind === 'task' ? map.get(item.id)!.map((id) => find(project, id)!).filter((i) => i.kind === 'ksa') : []

  const look = () => update((p) => markLooked(p, 'relationships', item), { quiet: true })
  return (
    <Walker
      noun="Box"
      doneWord="looked at"
      entries={items.map((i) => ({
        id: i.id,
        text: nameOf(i) + (flagged.has(i.id) ? ' (needs review)' : ''),
        done: done(i),
        flagged: flagged.has(i.id),
      }))}
      walk={walk}
      title={nameOf(item)}
      name={<TiledName item={item} />}
      onLeave={look}
      after={after}
      guidance={guidance}
      side={(
        <DrawingMap
          project={project}
          item={item}
          items={items}
          flagged={flagged}
          onPick={(n) => {
            if (items[n] !== item) look()
            go(n)
            heading.current?.focus()
          }}
        />
      )}
    >
      {pending.filter((r) => r.item.id === item.id).map((r) => (
        <ReviewNote
          key={r.link.to}
          review={r}
          subject="Something learned before this"
          gone={`“${r.was}” came before this and is no longer in the hierarchy.`}
          about={nameOf(item)}
          onDone={() => {
            update((p) => markReviewed(p, r))
            heading.current?.focus()
          }}
        />
      ))}
      {others.length === 0 ? (
        <p className="muted">There is no other {item.kind === 'task' ? 'task' : 'KSA'} to compare it with.</p>
      ) : (
        <fieldset className="choices">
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
                <TiledName item={o}>{loop && <span className="muted"> (comes after this one)</span>}</TiledName>
              </label>
            )
          })}
        </fieldset>
      )}
      {fromLines.length > 0 && (
        <div className="under">
          <p>Already under it, because its lines need them:</p>
          <ul>{fromLines.map((k) => <li key={k.id}><TiledName item={k} /></li>)}</ul>
        </div>
      )}
    </Walker>
  )
}

const ANSWERS: Entering[] = ['yes', 'partly', 'no']

/** Whether entering students already have each task and KSA. `basis` is the T-Pop's questions, and where they are. */
export function Prerequisites({ section, project, update, basis, from, memory, guidance, after, outlineHref }: Props & {
  section: Extract<Section, { type: 'prerequisites' }>
  basis: FieldDef[]
  from: { href: string; title: string } | undefined
}) {
  const items = bottomUp(project)
  const pending = reviews(project).filter((r) => r.link.field === ENTERING)
  const flagged = new Set(pending.map((r) => r.item.id))
  const walk = useWalk(items, (i) => isDone(project, 'prerequisites', i) && !flagged.has(i.id), memory)
  const { item, go, heading } = walk
  const radios = useId()
  const [wide] = useState(() => window.matchMedia?.('(min-width: 68rem)').matches ?? false)
  if (!item) return <Empty href={outlineHref}>{NOTHING}</Empty>

  const tpop = single(project, 'tpop')
  const answers = basis.filter((f) => tpop?.values[f.id]?.trim())
  const answer = enteringOf(item)
  const settle = (r: Review) => {
    update((p) => markReviewed(p, r))
    heading.current?.focus()
  }

  return (
    <Walker
      noun="Box"
      doneWord="decided"
      entries={items.map((i) => ({
        id: i.id,
        text: nameOf(i) + (flagged.has(i.id) ? ' (needs review)' : isDone(project, 'prerequisites', i) ? '' : lacksNote(i) ? ' (not finished)' : ' (not decided)'),
        done: isDone(project, 'prerequisites', i),
        flagged: flagged.has(i.id),
      }))}
      walk={walk}
      title={nameOf(item)}
      name={<TiledName item={item} />}
      after={after}
      guidance={(
        <>
          {guidance}
          {answers.length > 0 ? (
            <details className="walk-basis" open={wide}>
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
        </>
      )}
      side={(
        <DrawingMap
          project={project}
          line={section.labels}
          item={item}
          items={items}
          flagged={flagged}
          onPick={(n) => {
            go(n)
            heading.current?.focus()
          }}
        />
      )}
    >
      {pending.filter((r) => r.item === tpop).map((r) => (
        <ReviewNote
          key={r.link.part}
          review={r}
          subject={`Since you began deciding, an answer changed. “${basis.find((f) => f.id === r.link.part)?.label ?? r.link.part}”`}
          about={basis.find((f) => f.id === r.link.part)?.label ?? r.link.part!}
          onDone={() => settle(r)}
        />
      ))}
      {pending.filter((r) => r.item.id === item.id).map((r) => (
        <ReviewNote key="self" review={r} subject="When you decided, this" about={nameOf(item)} onDone={() => settle(r)} />
      ))}
      <fieldset className="choices">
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
          <label htmlFor={`note-${item.id}`}>{section.note}</label>
          <textarea
            id={`note-${item.id}`}
            value={item.values.enteringNote ?? ''}
            onChange={(e) => update((p) => setValue(p, item.id, 'enteringNote', e.target.value))}
          />
        </div>
      )}
    </Walker>
  )
}
