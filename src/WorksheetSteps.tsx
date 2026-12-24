import type { ReactNode } from 'react'
import { nameOf } from './hierarchy'
import { Field, FieldHints, Follows, type Hints } from './Field'
import { TiledName } from './KsaType'
import {
  ABOUT, childrenOf, isAbout, ksas, link, markReviewed, objectiveOf, outline, OUTLINED, removeItem, reviews, sheetOf, TAUGHT, taughtIn, trainingOf, unlink,
  VARYING, WITHIN, type Item, type Project, type Review,
} from './model'
import { targets, tasksNeeding } from './objectives'
import { OutlineEditor } from './OutlineEditor'
import { grouped, settles, type FieldDef, type Section } from './pack'
import { isOutlined } from './progress'
import { quoted, ReviewNote } from './ReviewNote'
import type { Update } from './useProject'
import { Empty, EntryList, useWalk, Walker, type WalkProps } from './Walker'
import {
  asked, linesIn, ownKsas, rowsOf, sayList, sheetGaps, sheetTargets, sheetValues, startOf, straySheets, trainIn, undecidedKsas, writeSheet,
  type Values, type WorksheetSection,
} from './worksheets'

/** Where the objective can be changed. */
export type Home = { href: string; title: string; open: (id: string, field: string) => void }

/** A question, set under the one that led to it. */
export function Question({ field, fields, values, objective = {}, problem, onOpen, onChange }: {
  field: FieldDef
  /** All the section's, for an answer that starts from an earlier one. */
  fields: FieldDef[]
  values: Values
  objective?: Values | undefined
  problem?: { say: string | undefined }
  onOpen?: (() => void) | undefined
  onChange: (value: string, undo?: string) => void
}) {
  if (field.type === 'note') {
    return (
      <p className="outcome">
        <span>{field.label}{field.more && ` ${field.more}`}</span>
        {field.open && onOpen && <button type="button" className="quiet" onClick={onOpen}>{field.open}</button>}
      </p>
    )
  }
  return (
    <Field
      field={field}
      value={values[field.id]}
      start={startOf(fields, values, field)}
      more={moreHints(field, values, objective)}
      onChange={onChange}
      {...(problem && { problem: problem.say })}
    />
  )
}

/** Hints that depend on what is written: the objective's own words, or how many are needed. */
function moreHints(field: FieldDef, values: Values, objective: Values): Hints {
  if (field.type === 'longtext' && field.aid) {
    const parts = field.aid.fields.map((f) => objective[f]?.trim().replace(/\.$/, '')).filter((t) => t && !/^n\/?a$/i.test(t))
    return parts.length ? [{ text: `${field.aid.say} ${parts.join('. ')}.` }] : []
  }
  if (field.type !== 'list' || !field.atLeast) return []
  const most = Math.max(0, ...rowsOf(values[field.atLeast.of]).map((r) => linesIn(r[1]).length))
  return most ? [{ text: field.atLeast.say.replace('{n}', String(most)) }] : []
}

/** Something written in an earlier step, with the way back to it. */
export function Carried({ label, text, home, onOpen }: { label: string; text: string | undefined; home: Pick<Home, 'href' | 'title'> | undefined; onOpen?: () => void }) {
  return (
    <>
      <p className="field-label">{label}</p>
      <p>
        {text?.trim() || <span className="muted">Not filled in yet</span>}{' '}
        {home && <a href={home.href} onClick={onOpen && ((e) => { e.preventDefault(); onOpen() })}>{text?.trim() ? 'Change it in' : 'Go to'} {home.title}</a>}
      </p>
    </>
  )
}

type Props = WalkProps & {
  project: Project
  update: Update
  /** Where tasks or KSAs are written, for when there are none. */
  source: { href: string; title: string } | undefined
  home: Home | undefined
  /** Where it is decided how each KSA is trained. */
  decide: { href: string; title: string } | undefined
}

/** What to say, and where to go next, when there is nothing to go through. */
function Nothing({ of, project, source, decide, after, orphans, empty, undecided }: Pick<Props, 'project' | 'source' | 'decide' | 'after'> & {
  of: 'task' | 'ksa'
  orphans?: ReactNode
  empty: string
  undecided: ReactNode
}) {
  if (!(of === 'task' ? childrenOf(project) : ksas(project)).length) {
    return <>{orphans}<Empty href={source?.href} label={source && `Go to ${source.title}`}>{`There is no ${of === 'task' ? 'task' : 'KSA'} to work from yet.`}</Empty></>
  }
  return (
    <div className="ask">
      {orphans}
      {undecided || <p>{empty}</p>}
      {undecided && decide && <p><a className="primary" href={decide.href}>Go to {decide.title}</a></p>}
      {after && <p><a className={undecided ? 'button' : 'primary'} href={after.href}>Next: {after.section ? after.title : 'finished page'}</a></p>}
    </div>
  )
}

const Undecided = ({ project, say }: { project: Project; say: string | undefined }) => {
  const open = undecidedKsas(project)
  return say && open.length > 0 ? <p className="walk-note muted">{say} {open.map(nameOf).join('; ')}</p> : null
}

/** A test or practice for each task or KSA, one at a time. */
export function Worksheets({ section, project, update, source, home, decide, memory, guidance, after }: Props & { section: WorksheetSection }) {
  const items = sheetTargets(project, section)
  const pending = reviews(project).filter((r) => settles(section, r))
  const flagged = new Set(pending.map((r) => r.item.links.find(isAbout)?.to))
  const done = (i: Item) => !sheetGaps(project, section, i).length
  const walk = useWalk(items, (i) => done(i) && !flagged.has(i.id), memory)
  const { item, go, heading } = walk
  const what = section.kind === 'test' ? 'test' : 'practice'
  const undecided = section.kind === 'practice' && section.of === 'ksa' && undecidedKsas(project).length > 0 && <Undecided project={project} say={section.undecided} />

  const strays = straySheets(project, section)
  const orphans = strays.length > 0 && strays.map((o) => (
    <div key={o.id} className="review">
      <p><strong>Needs review.</strong> This {what} was for “{o.links.find((l) => l.field === ABOUT)!.seen}”, which has been removed:</p>
      <p>{(o.values.practice4 ?? o.values.practice3 ?? o.values.practice2 ?? o.values.practice1 ?? o.values.student ?? o.values.item)?.trim() || '(no text)'}</p>
      <button
        type="button"
        className="button"
        onClick={() => {
          update((p) => removeItem(p, o.id), { undo: `Removed the ${what} for “${o.links.find((l) => l.field === ABOUT)!.seen}”` })
          ;(heading.current ?? document.querySelector('h1'))?.focus()
        }}
      >
        Remove this {what}
      </button>
    </div>
  ))
  if (!item) return <Nothing {...{ project, source, decide, after, orphans, undecided }} of={section.of} empty={section.empty} />

  const values = sheetValues(project, section, item)
  const objective = objectiveOf(project, item.id)
  const openObjective = home && (() => home.open(item.id, 'text'))
  const fields = asked(section.fields, values)
  const write = (field: FieldDef) => (value: string, undo?: string) => update((p) => writeSheet(p, section, item, field.id, value), undo ? { undo } : undefined)
  const entries = items.map((i, n) => ({
    id: i.id,
    text: nameOf(i) + (flagged.has(i.id) ? ' (needs review)' : done(i) ? '' : ' (not finished)'),
    label: <TiledName item={i} />,
    number: `${n + 1}.`,
    done: done(i),
    flagged: flagged.has(i.id),
  }))

  const question = (f: FieldDef) => (
    <Follows key={f.id} depth={f.depth}>
      {f.type === 'needed' ? (
        <div className="field">
          <p className="field-label">{f.label}</p>
          <p>{tasksNeeding(project, item.id).map(nameOf).join('; ') || 'None'}</p>
        </div>
      ) : f.type === 'tasks' ? (
        <TaskChoice project={project} label={f.label} hints={f.hints} chosen={trainingOf(project, item.id).tasks} onChange={(tasks) => update((p) => trainIn(p, section, item, 'within', tasks))} />
      ) : (
        <Question
          field={f}
          fields={section.fields}
          values={values}
          objective={objective?.values}
          onOpen={openObjective}
          onChange={f.id === 'train' ? (v) => update((p) => trainIn(p, section, item, v as 'own' | 'within')) : write(f)}
        />
      )}
    </Follows>
  )
  const mine = pending.filter((r) => r.item === sheetOf(project, section.kind, item.id))
  const taught = section.taught ? taughtIn(project, item.id) : []
  const open = section.taught && section.undecided ? undecidedKsas(project, item.id) : []
  const lines = section.lines ? outline(project, item.id) : []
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
      side={<><EntryList label={section.title} doneWord="written" rows={entries} at={walk.at} onGo={go} />{undecided}</>}
    >
      {orphans}
      {mine.length > 0 && (
        <div className="review">
          {mine.map((r, n) => <p key={r.link.field + r.link.to}>{n === 0 && <><strong>Needs review.</strong> </>}{note(r, what, section.taught)}</p>)}
          <button
            type="button"
            className="button"
            onClick={() => {
              update((p) => mine.reduce(markReviewed, p))
              heading.current?.focus()
            }}
          >
            Still right<span className="visually-hidden"> for {nameOf(item)}</span>
          </button>
        </div>
      )}
      <div className="field">
        <Carried label={section.objective} text={objective?.values.text} home={home} {...(openObjective && { onOpen: openObjective })} />
      </div>
      {section.taught && (
        <div className="field">
          <p className="field-label">{section.taught}</p>
          {taught.length ? <ul className="walk-taught">{taught.map((k) => <li key={k.id}><TiledName item={k} /></li>)}</ul> : !open.length && <p>None</p>}
          {open.length > 0 && <p className="muted">{section.undecided} {open.map(nameOf).join('; ')}. {decide && <a href={decide.href}>Go to {decide.title}</a>}</p>}
        </div>
      )}
      {lines.length > 0 && (
        <details className="walk-basis" key={`lines ${item.id}`}>
          <summary className="muted">{section.lines}</summary>
          <ul className="walk-outline">
            {lines.map((l) => <li key={l.item.id} style={{ paddingLeft: `${l.depth * 1.5}rem` }}><span className="muted">{l.number}.</span> {l.item.values.text?.trim() || '(no text)'}</li>)}
          </ul>
        </details>
      )}
      <div className="sheet" key={`sheet ${item.id}`}>
        {grouped(fields).map((run) => run.group
          ? <section key={run.group} className="sheet-group" aria-label={run.group}><h3>{run.group}</h3>{run.fields.map(question)}</section>
          : run.fields.map(question))}
      </div>
    </Walker>
  )
}

/** What changed since a test or practice was written, in words. */
function note(r: Review, what: string, taught = ''): string {
  const list = (value: string | null) => (sayList(value ?? '') ? quoted(sayList(value!)) : 'nothing.')
  switch (r.link.field) {
    case VARYING:
      return `When you wrote this practice, the list in the test had ${list(r.was)} It now has ${list(r.now)}`
    case TAUGHT:
      if (r.now === null) return `“${r.was}” is no longer one of the “${taught}”.`
      return r.was ? `A KSA below said ${quoted(r.was)} It now says ${quoted(r.now)}` : `“${r.now}” is now one of the “${taught}”.`
    case WITHIN:
      return `“${r.was}” was chosen below, and is no longer one of the tasks here.`
    default:
      if (r.now === null) return `The objective this ${what} was written from has been removed.`
      return `When you wrote this ${what}, the objective said ${quoted(r.was)} It now says ${quoted(r.now)}`
  }
}

/** Which tasks a KSA is trained within. */
function TaskChoice({ project, label, hints = [], chosen, onChange }: {
  project: Project; label: string; hints?: Hints | undefined; chosen: string[]; onChange: (tasks: string[]) => void
}) {
  const tasks = targets(project, 'task')
  return (
    <fieldset className="choices">
      <legend>{label}</legend>
      <FieldHints hints={hints} />
      {tasks.map((t, n) => (
        <label key={t.id}>
          <input
            id={n === 0 ? 'field-tasks' : undefined}
            type="checkbox"
            checked={chosen.includes(t.id)}
            onChange={(e) => onChange(e.target.checked ? [...chosen, t.id] : chosen.filter((id) => id !== t.id))}
          />
          <span>{nameOf(t)}</span>
        </label>
      ))}
      {!tasks.length && <p className="muted">There is no task to choose.</p>}
    </fieldset>
  )
}

/** A task analysis for each KSA that is trained on its own. */
export function KsaOutlines({ section, project, update, source, home, decide, memory, guidance, after }: Props & { section: Extract<Section, { type: 'ksaOutlines' }> }) {
  const items = ownKsas(project)
  const pending = reviews(project).filter((r) => settles(section, r))
  const flagged = new Set(pending.map((r) => r.item.id))
  const done = (k: Item) => isOutlined(project, k)
  const walk = useWalk(items, (k) => done(k) && !flagged.has(k.id), memory)
  const { item, go, heading } = walk
  const undecided = undecidedKsas(project).length > 0 && <Undecided project={project} say={section.undecided} />
  if (!item) return <Nothing {...{ project, source, decide, after, undecided }} of="ksa" empty={section.empty} />

  // The outline rests on the KSA as it reads now, from its first line on.
  const change: Update = (fn, how) => update((p) => {
    const next = fn(p)
    if (next === p) return p
    return childrenOf(next, item.id).length ? link(next, item.id, OUTLINED, item.id) : unlink(next, item.id, OUTLINED, item.id)
  }, how)
  const entries = items.map((k, n) => ({
    id: k.id,
    text: nameOf(k) + (flagged.has(k.id) ? ' (needs review)' : done(k) ? '' : ' (not finished)'),
    label: <TiledName item={k} />,
    number: `${n + 1}.`,
    done: done(k),
    flagged: flagged.has(k.id),
  }))
  return (
    <Walker
      noun="KSA"
      doneWord="outlined"
      entries={entries}
      walk={walk}
      title={nameOf(item)}
      name={<TiledName item={item} />}
      after={after}
      guidance={guidance}
      side={<><EntryList label={section.title} doneWord="outlined" rows={entries} at={walk.at} onGo={go} />{undecided}</>}
    >
      {pending.filter((r) => r.item === item).map((r) => (
        <ReviewNote
          key={r.link.to}
          review={r}
          subject="When you wrote this outline, the KSA"
          about={nameOf(item)}
          onDone={() => {
            update((p) => markReviewed(p, r))
            heading.current?.focus()
          }}
        />
      ))}
      <div className="field">
        <Carried label={section.objective} text={objectiveOf(project, item.id)?.values.text} home={home} {...(home && { onOpen: () => home.open(item.id, 'text') })} />
      </div>
      <div className="field">
        <p className="field-label">{section.label}</p>
        <FieldHints hints={[{ text: section.help }]} />
        <OutlineEditor key={item.id} project={project} update={change} root={item.id} />
      </div>
    </Walker>
  )
}
