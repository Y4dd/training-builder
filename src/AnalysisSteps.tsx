import { useRef, type KeyboardEvent, type ReactNode } from 'react'
import { acts, factorFields, factorGaps, factorName, hasCause, noesIn, sayNoes, sentenceGaps, writeAct, writeFactor, type SentenceSection } from './analysis'
import { Follows } from './Field'
import { Icon, ICONS } from './Icon'
import { describe, link, LISTED, markReviewed, reviews, single, type Item, type Project } from './model'
import { OutlineEditor } from './OutlineEditor'
import { settles, type Factor, type HpsDef, type Section } from './pack'
import { quoted, ReviewNote } from './ReviewNote'
import type { Update } from './useProject'
import { Empty, EntryList, useWalk, Walker, type WalkProps } from './Walker'
import { asked } from './worksheets'
import { Carried, Question, type Home } from './WorksheetSteps'
import './hps.css'

type Props = WalkProps & { project: Project; update: Update }

const ARROWS: Record<string, [number, number]> = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }

/** The six factors around the performance, with what each one's answers come to. Without `onGo` it is only a picture. */
export function HpsMap({ def, state, at, onGo }: { def: HpsDef; state: (factor: Factor) => ReactNode; at?: number; onGo?: (n: number) => void }) {
  const map = useRef<HTMLOListElement>(null)
  // The arrows follow what is on screen: the diagram isn't in the order of the letters, and on a narrow screen it is a list.
  const onKeyDown = (e: KeyboardEvent, n: number) => {
    const way = ARROWS[e.key]
    if (!way) return
    e.preventDefault()
    const boxes = [...map.current!.querySelectorAll('button')]
    const places = boxes.map((b) => b.getBoundingClientRect())
    const ahead = places
      .map((p, i) => ({ i, x: p.left - places[n]!.left, y: p.top - places[n]!.top }))
      .map(({ i, x, y }) => ({ i, far: x * way[0] + y * way[1], off: Math.abs(x * way[1] + y * way[0]) }))
      .filter((b) => b.far > 5 && b.off < 5)
      .sort((a, b) => a.far - b.far)[0]
    if (!ahead) return
    onGo!(ahead.i)
    boxes[ahead.i]!.focus()
  }
  const spot = (factor: Factor) => Object.entries(def.spots).find(([, id]) => id === factor.id)?.[0]
  return (
    <div className="hps">
      <svg viewBox="0 0 1000 432" preserveAspectRatio="none" aria-hidden="true">
        <path d="M165 100V165M500 100V165M835 100V165M340 190V292M165 316V292H500V316M835 316V250M20 180H275M400 180H740" />
        <path strokeDasharray="6 5" d="M945 200V250H60V194" />
        <path d="M267 174L276 180L267 186M732 174L741 180L732 186M54 201L60 192L66 201" />
      </svg>
      <ol ref={map}>
        {def.factors.map((f, n) => {
          const inside = <><span><b>{f.id}.</b> {f.title}</span><span className="hps-state">{state(f)}</span></>
          return (
            <li key={f.id} data-spot={spot(f)}>
              {onGo
                ? <button type="button" className="hps-box" tabIndex={n === at ? 0 : -1} aria-current={n === at || undefined} onClick={() => onGo(n)} onKeyDown={(e) => onKeyDown(e, n)}>{inside}</button>
                : <div className="hps-box">{inside}</div>}
            </li>
          )
        })}
      </ol>
      {Object.entries(def.flow).map(([place, word]) => <span key={place} className="hps-word" data-flow={place} aria-hidden="true">{word}</span>)}
    </div>
  )
}

/** The questions about one factor at a time, beside the diagram of all six. `labels` are the discrepancy's questions. */
export function Hps({ def, labels, project, update, memory, guidance, after }: Props & { def: HpsDef; labels: Record<string, string> }) {
  const analysis = single(project, 'analysis')!
  const { values } = analysis
  const pending = reviews(project).filter((r) => settles({ ...def, id: '', title: '' }, r))
  const flagged = (f: Factor) => pending.length > 0 && hasCause(def, f, values)
  const done = (f: Factor) => !factorGaps(def, f, values).length
  const walk = useWalk(def.factors, (f) => done(f) && !flagged(f), memory)
  const factor = walk.item!
  return (
    <Walker
      noun={def.noun}
      doneWord="answered"
      entries={def.factors.map((f) => ({ id: f.id, text: factorName(f), done: done(f), flagged: flagged(f) }))}
      walk={walk}
      title={factorName(factor)}
      after={after}
      guidance={guidance}
      side={(
        <HpsMap
          def={def}
          at={walk.at}
          onGo={walk.go}
          state={(f) => (flagged(f)
            ? <><Icon d={ICONS.flag} /><span className="visually-hidden">needs review</span></>
            : done(f) ? sayNoes(def, noesIn(f, analysis)) : <><i className="todo" /><span className="visually-hidden">not answered yet</span></>)}
        />
      )}
    >
      {flagged(factor) && (
        <div className="review">
          {pending.map((r, n) => (
            <p key={r.link.part}>
              {n === 0 && <><strong>Needs review.</strong> </>}“{labels[r.link.part!]}” said {quoted(r.was)} It now says {quoted(r.now)}
            </p>
          ))}
          <button
            type="button"
            className="button"
            onClick={() => {
              update((p) => pending.reduce(markReviewed, p))
              walk.heading.current?.focus()
            }}
          >
            Still right<span className="visually-hidden"> for {def.cause} and {def.solution}</span>
          </button>
        </div>
      )}
      {factorFields(def, factor, values).map((f) => (
        <Question key={f.id} field={f} fields={[]} values={values} onChange={(v) => update((p) => writeFactor(p, f, v))} />
      ))}
    </Walker>
  )
}

/** The performances that would show the goal is met. */
export function GoalList({ section, project, update, home }: { section: Extract<Section, { type: 'goalList' }>; project: Project; update: Update; home: Pick<Home, 'href' | 'title'> | undefined }) {
  const goal = single(project, 'goal')!
  const review = reviews(project).find((r) => settles(section, r))
  // The list is written for the goal as it reads now.
  const written: Update = (fn, how) => update((p) => {
    const next = fn(p)
    return next !== p && describe(goal) ? link(next, goal.id, LISTED, goal.id) : next
  }, how)
  return (
    <div className="form">
      <div className="field" id={`note-${goal.id}`} tabIndex={-1}>
        <Carried label={section.goal} text={goal.values.text} home={home} />
        {review && (
          <ReviewNote
            review={review}
            subject={section.goal}
            about={section.title}
            onDone={() => {
              update((p) => markReviewed(p, review))
              document.querySelector('h1')?.focus()
            }}
          />
        )}
      </div>
      <OutlineEditor project={project} update={written} root={goal.id} words={section.words} />
    </div>
  )
}

/** Each performance as a full sentence, and what happens next with it. */
export function Sentences({ section, project, update, memory, guidance, after, source }: Props & { section: SentenceSection; source: { href: string; title: string } | undefined }) {
  const lines = acts(project)
  const pending = reviews(project).filter((r) => settles(section, r))
  const flagged = (i: Item) => pending.some((r) => r.item === i)
  const done = (i: Item) => !sentenceGaps(section, i).length
  const walk = useWalk(lines.map((l) => l.item), (i) => done(i) && !flagged(i), memory)
  const { item, heading } = walk
  if (!item) return <Empty href={source?.href} label={source && `Go to ${source.title}`}>{section.empty}</Empty>

  const name = (i: Item) => i.values.text?.trim() || '(no text)'
  const entries = lines.map(({ item: i, path }) => ({
    id: i.id, text: name(i) + (flagged(i) ? ' (needs review)' : done(i) ? '' : ' (not finished)'), label: name(i), number: `${path}.`, done: done(i), flagged: flagged(i),
  }))
  const review = pending.find((r) => r.item === item)
  return (
    <Walker
      noun={section.noun}
      doneWord="written"
      entries={entries}
      walk={walk}
      title={name(item)}
      after={after}
      guidance={guidance}
      side={<EntryList label={section.title} doneWord="written" rows={entries} at={walk.at} onGo={walk.go} />}
    >
      {review && (
        <ReviewNote
          review={review}
          subject="When you wrote this sentence, the performance"
          shown
          about={name(item)}
          onDone={() => {
            update((p) => markReviewed(p, review))
            heading.current?.focus()
          }}
        />
      )}
      {asked(section.fields, item.values).map((f) => (
        <Follows key={f.id} depth={f.depth}>
          <Question field={f} fields={section.fields} values={item.values} onChange={(v) => update((p) => writeAct(p, item, f.id, v))} />
        </Follows>
      ))}
    </Walker>
  )
}
