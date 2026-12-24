import { useId } from 'react'
import { enteringOf, nameOf } from './hierarchy'
import { Field, Groups, Tip } from './Field'
import { TiledName } from './KsaType'
import { childrenOf, markReviewed, OBJECTIVE, removeItem, reviews, type Item, type Project } from './model'
import {
  gapsIn, objectiveOf, objectiveValues, setTraining, setWithin, strays, targets, tasksNeeding, tasksWithin, writeObjective,
  type ObjectiveSection, type Training,
} from './objectives'
import { settles } from './pack'
import { ReviewNote } from './ReviewNote'
import type { Update } from './useProject'
import { Empty, EntryList, useWalk, Walker, type WalkProps } from './Walker'

type Props = WalkProps & {
  section: ObjectiveSection
  project: Project
  update: Update
  /** Where tasks or KSAs are written, for when there are none. */
  source: { href: string; title: string } | undefined
}

const TRAINING: Training[] = ['unsure', 'own', 'within']

/** An objective for each task or KSA above the prerequisite line, one at a time. */
export function Objectives({ section, project, update, source, memory, guidance, after }: Props) {
  const items = targets(project, section.of)
  const pending = reviews(project).filter((r) => settles(section, r))
  const flagged = new Set(pending.map((r) => r.item.links.find((l) => l.field === OBJECTIVE)!.to))
  const done = (i: Item) => !gapsIn(project, section, i).length
  const walk = useWalk(items, (i) => done(i) && !flagged.has(i.id), memory)
  const { item, go, heading } = walk

  const orphans = strays(project, section.of).map((o) => (
    <div key={o.id} className="review">
      <p>
        <strong>Needs review.</strong> This objective was for “{o.links.find((l) => l.field === OBJECTIVE)!.seen}”, which has been removed:
      </p>
      <p>{o.values.text?.trim() || o.values.performance?.trim() || '(no text)'}</p>
      <button
        type="button"
        className="button"
        onClick={() => {
          update((p) => removeItem(p, o.id))
          const title = heading.current ?? document.querySelector('h1')
          title?.focus()
        }}
      >
        Remove this objective
      </button>
    </div>
  ))

  if (!item) {
    // Nothing written yet is different from nothing left to train.
    const none = section.of === 'task' ? !childrenOf(project).length : !project.items.some((i) => i.kind === 'ksa')
    if (none) return <>{orphans.length > 0 && <div className="ask">{orphans}</div>}<Empty href={source?.href} label={source && `Go to ${source.title}`}>{`There is no ${section.of === 'task' ? 'task' : 'KSA'} to write an objective for yet.`}</Empty></>
    return (
      <div className="ask">
        {orphans}
        <p>{section.empty}</p>
        {after && <p><a className="primary" href={after.href}>Next: {after.section ? after.title : 'finished page'}</a></p>}
      </div>
    )
  }

  const values = objectiveValues(project, item)
  const entering = enteringOf(item)
  const entries = items.map((i, n) => ({
    id: i.id,
    text: nameOf(i) + (flagged.has(i.id) ? ' (needs review)' : done(i) ? '' : ' (not finished)'),
    label: <TiledName item={i} />,
    number: `${n + 1}.`,
    done: done(i),
    flagged: flagged.has(i.id),
  }))
  return (
    <Walker
      noun={section.noun}
      doneWord="written"
      entries={entries}
      walk={walk}
      title={nameOf(item)}
      name={<TiledName item={item} />}
      after={after}
      guidance={guidance}
      side={<EntryList label={section.title} doneWord="written" rows={entries} at={walk.at} onGo={go} />}
    >
      {orphans}
      {pending.filter((r) => r.item === objectiveOf(project, item.id)).map((r) => (
        <ReviewNote
          key={r.link.field + r.link.to + r.link.part}
          review={r}
          subject={r.link.field !== OBJECTIVE ? 'A task chosen below' : `When you wrote this objective, the ${r.link.part ? 'note on what still needs training' : section.of === 'task' ? 'task' : 'KSA'}`}
          gone={`“${r.was}” was chosen below, and is no longer one of the tasks here.`}
          about={nameOf(item)}
          onDone={() => {
            update((p) => markReviewed(p, r))
            heading.current?.focus()
          }}
        />
      ))}
      {entering === undefined && <p className="muted">{section.undecided}</p>}
      {entering === 'partly' && <p className="muted">{section.partly} {item.values.enteringNote}</p>}
      <Groups fields={section.fields}>
        {(f) => (
          <Field key={f.id} field={f} value={values[f.id] ?? ''} onChange={(v) => update((p) => writeObjective(p, item.id, f.id, v))} />
        )}
      </Groups>
      {section.training && <TrainingChoice section={section} project={project} update={update} item={item} />}
    </Walker>
  )
}

/** Whether a KSA is trained by itself or within tasks, and which. */
function TrainingChoice({ section, project, update, item }: { section: ObjectiveSection; project: Project; update: Update; item: Item }) {
  const words = section.training!
  const radios = useId()
  const train = objectiveValues(project, item).train
  const tasks = targets(project, 'task')
  const chosen = tasksWithin(project, item.id)
  const elsewhere = tasksNeeding(project, item.id).filter((t) => !chosen.includes(t.id))
  const all = targets(project, 'ksa')
  const allUnsure = all.every((k) => objectiveOf(project, k.id)?.values.train === 'unsure')
  return (
    <>
      <fieldset className="choices">
        <legend>{words.question}</legend>
        {TRAINING.map((t, n) => (
          <label key={t}>
            <input
              id={n === 0 ? 'field-train' : undefined}
              type="radio"
              name={radios}
              checked={train === t}
              onChange={() => update((p) => setTraining(p, item.id, t))}
            />
            <span>{words[t]}</span>
          </label>
        ))}
      </fieldset>
      {words.allUnsure && allUnsure && <Tip>{words.allUnsure}</Tip>}
      {train === 'within' && (
        <fieldset className="choices">
          <legend>{words.which}</legend>
          {tasks.map((t, n) => (
            <label key={t.id}>
              <input
                id={n === 0 ? 'field-within' : undefined}
                type="checkbox"
                checked={chosen.includes(t.id)}
                onChange={(e) => update((p) => setWithin(p, item.id, t.id, e.target.checked))}
              />
              <span>{nameOf(t)}</span>
            </label>
          ))}
          {!tasks.length && <p className="muted">There is no task to choose.</p>}
        </fieldset>
      )}
      {train === 'within' && chosen.length > 1 && (
        <Field
          field={{ id: 'split', type: 'longtext', label: words.split }}
          value={objectiveOf(project, item.id)?.values.split ?? ''}
          onChange={(v) => update((p) => writeObjective(p, item.id, 'split', v))}
        />
      )}
      {train === 'within' && chosen.length > 0 && elsewhere.length > 0 && (
        <p className="muted">{words.before} {elsewhere.map(nameOf).join('; ')}</p>
      )}
    </>
  )
}
