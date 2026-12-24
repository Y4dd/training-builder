import { Fragment, useEffect, useId, useMemo, useRef, type CSSProperties, type ReactNode } from 'react'
import { acts, factorFields, factorGaps, factorName, goalLines, hasCause, isListed, noesIn, sayNoes, sentenceGaps } from './analysis'
import { HpsMap } from './AnalysisSteps'
import { enteringOf, members, nameOf } from './hierarchy'
import { HierarchyDrawing } from './HierarchyDrawing'
import { Icon, ICONS } from './Icon'
import { LetteredName } from './KsaType'
import { layout, printPage } from './layout'
import { bareKsa, CAUSE, childrenOf, find, ksaLabel, ksas, ksasFor, projectName, outline, reviews, sheetOf, single, taughtIn, trainingOf, type Item, type Kind, type Project, type Review } from './model'
import { isDone } from './progress'
import { gapsIn, objectiveOf, objectiveValues, targets, tasksNeeding, tasksWithin, type ObjectiveSection } from './objectives'
import { grouped, settles, valueOf, type DocPart, type FieldDef, type Section, type StepDef } from './pack'
import { asked, isAnswered, linesIn, ownKsas, sheetGaps, sheetTargets, sheetValues, startOf, undecidedKsas, writtenRows, type Values } from './worksheets'
import './document.css'

const EMPTY = 'Not filled in yet'
const targetId = (taskId: string) => `doc-${taskId}`

/** What can be written somewhere: a part of a page, a KSA's own text, or where a KSA is trained. */
export type Written = DocPart | { type: 'ksaList' } | { type: 'training' }
type Blank = { part: Written; id?: string; field?: string }

function objectivesOf(step: StepDef, id: string): ObjectiveSection | undefined {
  return step.sections.find((s): s is ObjectiveSection => s.type === 'objectives' && s.id === id)
}

/** The form or the set of tests or practices that a part of the page shows. */
function sheetsOf(step: StepDef, part: DocPart): Extract<Section, { type: 'form' | 'worksheet' }> | undefined {
  const section = part.type === 'worksheet' && step.sections.find((s) => s.id === part.section)
  return section && (section.type === 'form' || section.type === 'worksheet') ? section : undefined
}

/** The part's section, when it is there and is of this type. */
function sectionOf<T extends Section['type']>(step: StepDef, id: string, type: T) {
  return step.sections.find((s): s is Extract<Section, { type: T }> => s.id === id && s.type === type)
}

/** What a form's part of the page shows: the questions its answers lead to, without what this step already says. */
function shownFields(project: Project, { kind, fields }: Extract<Section, { type: 'form' }>): FieldDef[] {
  return asked(fields, single(project, kind)?.values ?? {}).filter((f) => f.type !== 'carried' || f.from.kind !== kind)
}

/** Everything the page would show as not written yet, in reading order. */
export function blanksIn(project: Project, step: StepDef): Blank[] {
  const noText = (text: string | undefined) => !text?.trim()
  const lines = outline(project)
  const outlineBlanks = lines.filter((l) => noText(l.item.values.text)).map((l): Blank => ({ part: { type: 'outline', ksas: false }, id: l.item.id }))
  const ksaBlanks = ksas(project).filter((k) => noText(bareKsa(k.values.text ?? ''))).map((k): Blank => ({ part: { type: 'ksaList' }, id: k.id }))
  // Until then nobody knows whether these belong on the page.
  const unplaced = () => undecidedKsas(project).map((k): Blank => ({ part: { type: 'training' }, id: k.id, field: 'train' }))
  return step.document.parts.flatMap((part): Blank[] => {
    switch (part.type) {
      case 'heading':
        return []
      case 'field': {
        const field = step.sections.flatMap((s) => (s.type === 'form' && s.kind === part.kind ? s.fields : [])).find((f) => f.id === part.field)
        return noText(field ? valueOf(project, part.kind, field) : single(project, part.kind)?.values[part.field]) ? [{ part }] : []
      }
      case 'fields': {
        const section = step.sections.find((s) => s.id === part.section)
        return section?.type !== 'form' ? [] : shownFields(project, section)
          .filter((f) => f.type !== 'note' && noText(valueOf(project, section.kind, f)))
          .map((f) => ({ part: { type: 'field', kind: section.kind, field: f.id, label: f.label } }))
      }
      case 'hps': {
        const section = sectionOf(step, part.section, 'hps')
        const { values } = single(project, 'analysis')!
        return section ? section.factors.flatMap((f) => factorGaps(section, f, values).map((field) => ({ part, id: f.id, field }))) : []
      }
      case 'goalList': {
        if (!sectionOf(step, part.section, 'goalList')) return []
        const all = goalLines(project)
        return all.length ? all.filter((l) => !isListed(project, l)).map((l) => ({ part, id: l.item.id })) : [{ part }]
      }
      case 'sentences': {
        const section = sectionOf(step, part.section, 'sentences')
        return section ? acts(project).flatMap(({ item }) => sentenceGaps(section, item).map((field) => ({ part, id: item.id, field }))) : []
      }
      case 'objectives': {
        const section = objectivesOf(step, part.section)
        if (!section) return []
        if (!lines.length) return section.of === 'task' ? [{ part: { type: 'outline', ksas: false } }] : []
        if (section.of === 'ksa' && !ksas(project).length) return [{ part: { type: 'ksaList' } }]
        return targets(project, section.of).flatMap((t) => gapsIn(project, section, t).map((field) => ({ part, id: t.id, field })))
      }
      case 'worksheet': {
        const section = sheetsOf(step, part)
        if (!section) return []
        if (section.type === 'form') {
          const values = single(project, section.kind)?.values ?? {}
          return asked(section.fields, values)
            .filter((f) => (f.type === 'carried' ? noText(valueOf(project, section.kind, f)) : !isAnswered(f, values[f.id])))
            .map((f) => ({ part: { type: 'field', kind: section.kind, field: f.id, label: f.label } }))
        }
        if (!lines.length) return section.of === 'task' ? [{ part: { type: 'outline', ksas: false } }] : []
        if (section.of === 'ksa' && !ksas(project).length) return [{ part: { type: 'ksaList' } }]
        return [
          ...sheetTargets(project, section).flatMap((t) => sheetGaps(project, section, t).map((field) => ({ part, id: t.id, field }))),
          ...(section.kind === 'practice' && section.of === 'ksa' ? unplaced() : []),
        ]
      }
      case 'ksaOutlines':
        if (!ksas(project).length) return [{ part: { type: 'ksaList' } }]
        return [...ownKsas(project).flatMap((k): Blank[] => {
          const own = outline(project, k.id)
          return own.length ? own.filter((l) => noText(l.item.values.text)).map((l) => ({ part, id: k.id, field: l.item.id })) : [{ part, id: k.id }]
        }), ...unplaced()]
      case 'outline':
        if (!lines.length) return [{ part }]
        // Only KSAs that a line needs are on the page.
        return part.ksas ? [...outlineBlanks, ...ksaBlanks.filter((b) => lines.some((l) => ksasFor(project, l.item.id).some((k) => k.id === b.id)))] : outlineBlanks
      case 'hierarchy':
        if (!lines.length) return [{ part: { type: 'outline', ksas: false } }]
        // A box with no text is one blank, whether or not it is decided.
        return members(project).flatMap((i): Blank[] =>
          [...outlineBlanks, ...ksaBlanks].filter((b) => b.id === i.id).concat(part.line && !isDone(project, 'prerequisites', i) ? { part, id: i.id } : []).slice(0, 1),
        )
    }
  })
}

const some = (n: number, one: string, many: string) => (n ? [`${n} ${n === 1 ? one : many}`] : [])

/** The buttons don't use links to #ids because the shell routes on the hash. */
function jumpTo(taskId: string) {
  const title = document.getElementById(targetId(taskId))!
  if (title.parentElement instanceof HTMLDetailsElement) title.parentElement.open = true
  title.focus({ preventScroll: true })
  title.scrollIntoView()
}

export function StepDocument({ project, step, onEdit, onReview }: {
  project: Project
  step: StepDef
  onEdit: (part: Written, id?: string, field?: string) => void
  onReview: (review: Review) => void
}) {
  const page = useRef<HTMLElement>(null)
  const contentsTitle = useId()

  // A closed <details> prints closed, so open them all for printing and then close the same ones.
  useEffect(() => {
    let opened: HTMLDetailsElement[] = []
    const before = () => {
      for (const task of page.current!.querySelectorAll<HTMLDetailsElement>('details:not([open])')) {
        task.open = true
        opened.push(task)
      }
    }
    const after = () => {
      for (const task of opened) task.open = false
      opened = []
    }
    window.addEventListener('beforeprint', before)
    window.addEventListener('afterprint', after)
    return () => {
      window.removeEventListener('beforeprint', before)
      window.removeEventListener('afterprint', after)
    }
  }, [])

  const { title, parts } = step.document
  const pending = reviews(project).filter((r) => step.sections.some((s) => settles(s, r)))
  const flagged = new Set(pending.map((r) => r.item.id))
  const tasks = childrenOf(project)
  const blanks = blanksIn(project, step)
  const performance = single(project, 'performance')!
  const contents = parts.flatMap((p) => {
    const section = p.type === 'objectives' && objectivesOf(step, p.section)
    const sheets = sheetsOf(step, p)
    if (sheets) return sheets.type === 'form' ? (performance.values.text?.trim() ? [performance] : []) : sheetTargets(project, sheets)
    return section ? targets(project, section.of) : p.type === 'ksaOutlines' ? ownKsas(project) : p.type === 'outline' ? tasks : []
  })
  const left = [...some(flagged.size, 'item to review', 'items to review'), ...some(blanks.length, 'blank', 'blanks')]
  const drawing = parts.find((p) => p.type === 'hierarchy')
  const paper = useMemo(() => {
    if (!drawing) return null
    const { width, height } = layout(project, drawing.line)
    return printPage(width, height)
  }, [project, drawing])

  /** For a blank that another part of the page already has the button for. */
  const nothing = <div className="doc-unwritten"><span className="no-print">{EMPTY}</span></div>
  const unwritten = (part: Written, what: string, ...at: [id: string, field: string] | []) => (
    <div className="doc-unwritten">
      <span className="no-print">{EMPTY}</span>
      <button className="quiet no-print" onClick={() => onEdit(part, ...at)}>
        Fill it in<span className="visually-hidden">: {what}</span>
      </button>
    </div>
  )

  const objective = (section: ObjectiveSection, part: DocPart, target: Item, n: number) => {
    const values = objectiveValues(project, target)
    const row = (id: string, label: string, text: string | undefined) => (
      <dl key={id} className="doc-field" data-field={id}>
        <dt>{label}</dt>
        <dd>{text?.trim() || unwritten(part, `${label}, ${nameOf(target)}`, target.id, id)}</dd>
      </dl>
    )
    const { training } = section
    const within = tasksWithin(project, target.id)
    const inTasks = [
      ...targets(project, 'task').flatMap((t, i) => (within.includes(t.id) ? [`${i + 1}. ${nameOf(t)}`] : [])), // numbered as their objectives are
      ...(within.length > 1 && values.split?.trim() ? [values.split.trim()] : []),
    ].join('\n')
    return (
      <section key={target.id} className="doc-objective">
        <h4 id={targetId(target.id)} tabIndex={-1}>{section.noun} {n + 1}</h4>
        <p className="doc-for"><LetteredName item={target} />{flagged.has(objectiveOf(project, target.id)?.id ?? '') && <NeedsReview />}</p>
        <Runs fields={section.fields}>{(f) => row(f.id, f.label, values[f.id])}</Runs>
        {training && row('train', training.question, training[values.train as 'own'])}
        {training && values.train === 'within' && row('within', training.which, inTasks)}
      </section>
    )
  }

  const row = (label: string, value: ReactNode, id?: string, open?: ReactNode) => (
    <dl key={id ?? label} className="doc-field" data-field={id}>
      <dt>{label}</dt>
      <dd>{value}{open}</dd>
    </dl>
  )

  /** One test or practice: what the student gets first, then the answers that led there. */
  const oneSheet = (part: Extract<DocPart, { type: 'worksheet' }>, kind: Kind, fields: FieldDef[], values: Values, target: Item, more: {
    n?: number
    item: Item | undefined
    top: ReactNode
    unwritten: (f: FieldDef) => ReactNode
  }) => {
    const on = asked(fields, values).filter((f) => f.type !== 'note' && f.type !== 'carried')
    const lead = part.lead.flatMap(({ label, fields: ids }) => {
      const field = ids.map((id) => on.find((f) => f.id === id)).find((f) => f && isAnswered(f, values[f.id]))
      if (!field) return []
      const texts = field.type === 'list' ? writtenRows(values[field.id]).map((r) => r.join(': ')) : [values[field.id]!.trim()]
      return [{ field, rows: texts.map((text, n) => ({ label: texts.length > 1 ? `${label} ${n + 1}` : label, text })) }]
    })
    // What leads the entry isn't repeated below it, and neither is an earlier step that was kept as it was.
    const shown = (f: FieldDef) => lead.some((l) => l.field === f)
      || (f.type === 'longtext' && !!values[f.id]?.trim() && (values[f.id] === startOf(fields, values, f) || lead.some((l) => l.rows[0]!.text === values[f.id]!.trim())))
    const how = kind === 'test' && target.kind === 'ksa' ? trainingOf(project, target.id).how : undefined
    const answer = (f: FieldDef): ReactNode => {
      const value = values[f.id]
      if (f.type === 'needed') return row(f.label, tasksNeeding(project, target.id).map(nameOf).join('; ') || 'None', f.id)
      if (f.type === 'tasks') {
        const names = trainingOf(project, target.id).tasks.flatMap((id) => find(project, id) ?? []).map(nameOf)
        return row(f.label, names.join('; ') || more.unwritten(f), f.id)
      }
      if (f.type === 'choice') return row(f.label, f.options.find((o) => o.id === value)?.label ?? more.unwritten(f), f.id)
      if (f.type !== 'list' || value === f.na) return row(f.label, value?.trim() || more.unwritten(f), f.id)
      const rows = writtenRows(value)
      const gap = !isAnswered(f, value) && more.unwritten(f)
      if (!rows.length) return row(f.label, gap, f.id)
      return row(f.label, (
        <>
          {f.columns.length > 1 ? (
            <table>
              <thead><tr>{f.columns.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
              <tbody>{rows.map((r, n) => <tr key={n}>{f.columns.map((c, i) => <td key={c}>{linesIn(r[i]).join('\n')}</td>)}</tr>)}</tbody>
            </table>
          ) : <ol>{rows.map((r, n) => <li key={n}>{r[0]}</li>)}</ol>}
          {gap}
        </>
      ), f.id)
    }
    return (
      <section key={target.id} className="doc-objective">
        <div className="doc-start">
          {more.n !== undefined && <h4 id={targetId(target.id)} tabIndex={-1}>{part.noun} {more.n + 1}{how && part.units && `: ${part.units[how]}`}</h4>}
          {(more.n !== undefined || target.values.text?.trim()) && (
            <p className="doc-for" {...(more.n === undefined && { id: targetId(target.id), tabIndex: -1 })}><LetteredName item={target} />{flagged.has(more.item?.id ?? '') && <NeedsReview />}</p>
          )}
          {lead.length > 0 && (
            <dl className="doc-lead">
              {lead.flatMap((l) => l.rows).map((r) => <Fragment key={r.label}><dt>{r.label}</dt><dd>{r.text}</dd></Fragment>)}
            </dl>
          )}
        </div>
        {more.top}
        <Runs fields={on.filter((f) => !shown(f))}>{answer}</Runs>
      </section>
    )
  }

  const undecided = (say: string | undefined) => {
    const open = undecidedKsas(project)
    return say && open.length > 0 && <div className="doc-unwritten doc-open"><span className="no-print">{say} {open.map(nameOf).join('; ')}</span></div>
  }

  const show = (part: DocPart): ReactNode => {
    if (part.type === 'worksheet') {
      const section = sheetsOf(step, part)
      if (!section) return null
      if (section.type === 'form') {
        const item = single(project, section.kind)
        const values = item?.values ?? {}
        const write = (f: FieldDef) => unwritten({ type: 'field', kind: section.kind, field: f.id, label: f.label }, f.label)
        const top = section.fields.filter((f) => f.type === 'carried').map((f) => row(f.label, valueOf(project, section.kind, f).trim() || write(f), f.id))
        return oneSheet(part, section.kind, section.fields, values, performance, { item, top, unwritten: write })
      }
      if (!tasks.length) return section.of === 'task' ? unwritten({ type: 'outline', ksas: false }, 'outline') : nothing
      if (section.of === 'ksa' && !ksas(project).length) return unwritten({ type: 'ksaList' }, 'KSAs')
      const all = sheetTargets(project, section)
      const open = section.kind === 'practice' && section.of === 'ksa' && undecided(section.undecided)
      if (!all.length) return open || <p>{section.empty}</p>
      return (
        <>
          {all.map((t, n) => {
            const taught = section.taught ? taughtIn(project, t.id) : []
            const unsaid = section.taught && section.undecided ? undecidedKsas(project, t.id) : []
            return oneSheet(part, section.kind, section.fields, sheetValues(project, section, t), t, {
              n,
              item: sheetOf(project, section.kind, t.id),
              top: (
                <>
                  {row(section.objective, objectiveOf(project, t.id)?.values.text?.trim() || nothing)}
                  {section.taught && row(section.taught, taught.length ? taught.map((k, i) => <Fragment key={k.id}>{i > 0 && '; '}<LetteredName item={k} /></Fragment>) : !unsaid.length && 'None', undefined, unsaid.length > 0 && <div className="doc-unwritten"><span className="no-print">{section.undecided} {unsaid.map(nameOf).join('; ')}</span></div>)}
                </>
              ),
              unwritten: (f) => unwritten(part, `${f.label}, ${nameOf(t)}`, t.id, f.id),
            })
          })}
          {open}
        </>
      )
    }
    if (part.type === 'ksaOutlines') {
      const section = step.sections.find((s) => s.id === part.section)
      if (section?.type !== 'ksaOutlines') return null
      if (!ksas(project).length) return unwritten({ type: 'ksaList' }, 'KSAs')
      const all = ownKsas(project)
      if (!all.length) return undecided(section.undecided) || <p>{section.empty}</p>
      return (
        <>
          {all.map((k, n) => (
            <section key={k.id} className="doc-objective">
              <h3 id={targetId(k.id)} tabIndex={-1}>{part.noun} {n + 1}</h3>
              <p className="doc-for"><LetteredName item={k} text={ksaLabel(k)} />{flagged.has(k.id) && <NeedsReview />}</p>
              {childrenOf(project, k.id).length
                ? <div className="doc-steps"><Lines project={project} ksas={false} flagged={new Set()} parent={k.id} /></div>
                : unwritten(part, `${section.label}, ${nameOf(k)}`, k.id, k.id)}
            </section>
          ))}
          {undecided(section.undecided)}
        </>
      )
    }
    if (part.type === 'fields') {
      const section = step.sections.find((s) => s.id === part.section)
      return section?.type === 'form' && (
        <>
          {part.titled && <h3 className="doc-heading">{section.title}</h3>}
          <Runs fields={shownFields(project, section)}>
            {(f) => (f.type === 'note' ? <p className="doc-outcome">{f.label}</p> : show({ type: 'field', kind: section.kind, field: f.id, label: f.label }))}
          </Runs>
        </>
      )
    }
    if (part.type === 'hps') {
      const section = sectionOf(step, part.section, 'hps')
      if (!section) return null
      const analysis = single(project, 'analysis')!
      const { values } = analysis
      const open = section.factors.find((f) => !noesIn(f, analysis) && factorGaps(section, f, values).length)
      return (
        <>
          <h3 className="doc-heading">{section.title}</h3>
          <HpsMap def={section} state={(f) => (noesIn(f, analysis) || !factorGaps(section, f, values).length ? sayNoes(section, noesIn(f, analysis)) : <span className="no-print">{EMPTY}</span>)} />
          {open && unwritten(part, factorName(open), open.id, factorGaps(section, open, values)[0]!)}
          {section.factors.filter((f) => noesIn(f, analysis)).map((f) => (
            <section key={f.id} className="doc-objective">
              <p className="doc-for">{factorName(f)}{pending.some((r) => r.link.field === CAUSE) && hasCause(section, f, values) && <NeedsReview />}</p>
              {factorFields(section, f, values).map((q) => {
                const value = values[q.id]
                if (!value?.trim()) return row(q.label, unwritten(part, q.label, f.id, q.id), q.id)
                return q.type === 'longtext' ? row(q.label, value.trim(), q.id) : value === 'no' && row(q.label, section.no, q.id)
              })}
            </section>
          ))}
        </>
      )
    }
    if (part.type === 'goalList') {
      const section = sectionOf(step, part.section, 'goalList')
      if (!section) return null
      const goal = single(project, 'goal')!
      return (
        <>
          <h3 className="doc-heading">{section.title}{pending.some((r) => settles(section, r)) && <NeedsReview />}</h3>
          {goalLines(project).length
            ? <div className="doc-steps"><Lines project={project} ksas={false} flagged={new Set()} parent={goal.id} vague={section.words.vague} /></div>
            : unwritten(part, section.title)}
        </>
      )
    }
    if (part.type === 'sentences') {
      const section = sectionOf(step, part.section, 'sentences')
      const all = section ? acts(project) : []
      return section && all.length > 0 && (
        <>
          <h3 className="doc-heading">{section.title}</h3>
          {all.map(({ item, path }) => (
            <section key={item.id} className="doc-objective">
              <p className="doc-for">{path}. {item.values.text?.trim() || EMPTY}{flagged.has(item.id) && <NeedsReview />}</p>
              {asked(section.fields, item.values).filter((f) => f.type !== 'note').map((f) => {
                const value = item.values[f.id]?.trim()
                return row(f.label, (f.type === 'choice' ? f.options.find((o) => o.id === value)?.label : value) || unwritten(part, `${f.label}, ${item.values.text ?? ''}`, item.id, f.id), f.id)
              })}
            </section>
          ))}
        </>
      )
    }
    if (part.type === 'objectives') {
      const section = objectivesOf(step, part.section)
      if (!section) return null
      if (!tasks.length) return section.of === 'task' ? unwritten({ type: 'outline', ksas: false }, 'outline') : nothing
      if (section.of === 'ksa' && !ksas(project).length) return unwritten({ type: 'ksaList' }, 'KSAs')
      const all = targets(project, section.of)
      return all.length ? all.map((t, n) => objective(section, part, t, n)) : <p>{section.empty}</p>
    }
    if (part.type === 'hierarchy') {
      if (!tasks.length) return unwritten({ type: 'outline', ksas: false }, 'outline')
      const partly = members(project).filter((i) => part.line && enteringOf(i) === 'partly')
      return (
        <div className="doc-hierarchy">
          {pending.length > 0 && <p><NeedsReview /></p>}
          <HierarchyDrawing project={project} line={part.line} flagged={flagged} />
          {partly.length > 0 && (
            <dl className="doc-field">
              {partly.map((i) => (
                <Fragment key={i.id}>
                  <dt><LetteredName item={i} /> ({part.line!.partly})</dt>
                  <dd>{i.values.enteringNote?.trim() || <span className="doc-unwritten"><span className="no-print">{EMPTY}</span></span>}</dd>
                </Fragment>
              ))}
            </dl>
          )}
        </div>
      )
    }
    if (part.type === 'heading') return <h3 className="doc-heading">{part.text}</h3>
    if (part.type === 'outline') {
      return tasks.length ? <Lines project={project} ksas={part.ksas} flagged={flagged} /> : unwritten(part, 'outline')
    }
    const item = single(project, part.kind)
    const field = step.sections.flatMap((s) => (s.type === 'form' && s.kind === part.kind ? s.fields : [])).find((f) => f.id === part.field)
    const text = (field ? valueOf(project, part.kind, field) : (item?.values[part.field] ?? '')).trim()
    const value = field?.type === 'choice' ? field.options.find((o) => o.id === text)?.label : text
    return (
      <dl className="doc-field" data-field={part.field}>
        <dt>{part.label}</dt>
        <dd>
          {value || unwritten(part, part.label)}
          {pending.some((r) => r.item === item && r.link.field === part.field) && <NeedsReview />}
        </dd>
      </dl>
    )
  }

  return (
    <article className="doc-page" ref={page} style={paper ? { '--print-width': `${paper.width}in` } as CSSProperties : undefined}>
      {paper && <style>{`@page drawing { size: ${paper.page.map((n) => `${n.toFixed(2)}in`).join(' ')}; margin: 0.6in; }`}</style>}
      <div className="doc-bar no-print">
        {left.length > 0 ? (
          <button
            className={pending[0] ? 'to-review' : 'primary'}
            onClick={() => (pending[0] ? onReview(pending[0]) : blanks[0]!.id ? (blanks[0]!.field ? onEdit(blanks[0]!.part, blanks[0]!.id, blanks[0]!.field) : onEdit(blanks[0]!.part, blanks[0]!.id)) : onEdit(blanks[0]!.part))}
          >
            {pending[0] && <Icon d={ICONS.flag} />} {left.join(', ')}<span>Show {pending.length + blanks.length > 1 ? 'the first' : 'it'}</span>
          </button>
        ) : <p className="doc-ready"><Icon d={ICONS.check} /> Nothing is blank or waiting for review</p>}
        <button className={left.length > 0 ? 'button' : 'primary'} onClick={() => window.print()}><Icon d={ICONS.print} /> Print or save as PDF</button>
      </div>
      {paper && Math.max(...paper.page) > 11 && (
        <p className="doc-sheet muted no-print">
          This drawing is too big to read on a letter page, so it prints on a {paper.page.map((n) => Math.ceil(n * 10) / 10).join(' by ')} inch one.
        </p>
      )}
      <div className="doc-layout">
        <div className="doc-paper">
          <header className="doc-head">
            <h2 className="doc-title">{title}</h2>
            <p>{projectName(project)}</p>
          </header>
          <div className="doc-body">
            {parts.map((part, i) => <Fragment key={i}>{show(part)}</Fragment>)}
          </div>
        </div>
        {contents.length > 0 && (
          <nav className="doc-contents no-print" aria-labelledby={contentsTitle}>
            <h3 id={contentsTitle}>On this page</h3>
            <ol data-plain={!parts.some((p) => p.type === 'outline') || undefined}>
              {contents.map((t) => (
                <li key={t.id}>
                  <button className="quiet" onClick={() => jumpTo(t.id)}>{t.values.text?.trim() ? <span><LetteredName item={t} /></span> : EMPTY}</button>
                </li>
              ))}
            </ol>
          </nav>
        )}
      </div>
    </article>
  )
}

function Runs({ fields, children }: { fields: FieldDef[]; children: (field: FieldDef) => ReactNode }) {
  return grouped(fields).map((run) => {
    const rows = run.fields.map((f) => <Fragment key={f.id}>{children(f)}</Fragment>)
    return run.group
      ? <div key={run.fields[0]!.id} className="doc-group"><p>{run.group}</p>{rows}</div>
      : <Fragment key={run.fields[0]!.id}>{rows}</Fragment>
  })
}

function NeedsReview() {
  return <> <span className="doc-review no-print">Needs review</span></>
}

/** Mirrors mark(): the type attribute, unlike a CSS rule, also survives being copied elsewhere. */
const NUMBERING = ['1', 'a', 'i'] as const

function Lines({ project, ksas, flagged, parent, vague, depth = 0 }: {
  project: Project
  ksas: boolean
  flagged: Set<string>
  parent?: string
  /** What a goal's line that is too vague to see is called. */
  vague?: string
  depth?: number
}) {
  const lines = childrenOf(project, parent)
  if (!lines.length) return null
  return (
    <ol type={NUMBERING[depth % 3]} className={parent ? undefined : 'doc-outline'}>
      {lines.map((item) => {
        const needs = ksas ? ksasFor(project, item.id) : []
        const text = (
          <>
            {item.kind === 'decision' && <><span className="doc-decision">Decision:</span> </>}
            {item.kind === 'fuzzy' && <><span className="doc-decision">{vague}:</span> </>}
            {item.values.text?.trim() || <span className="doc-unwritten"><span className="no-print">{EMPTY}</span></span>}
            {flagged.has(item.id) && <NeedsReview />}
          </>
        )
        const under = (
          <>
            {needs.length > 0 && (
              <ul className="doc-ksas">
                {needs.map((k) => <li key={k.id}><LetteredName item={k} text={ksaLabel(k)} />{flagged.has(k.id) && <NeedsReview />}</li>)}
              </ul>
            )}
            <Lines project={project} ksas={ksas} flagged={flagged} parent={item.id} vague={vague ?? ''} depth={depth + 1} />
          </>
        )
        if (parent) return <li key={item.id}><p>{text}</p>{under}</li>
        const foldable = needs.length > 0 || childrenOf(project, item.id).length > 0
        return (
          <li key={item.id} className="doc-task">
            {foldable
              ? <details open><summary id={targetId(item.id)}>{text}</summary>{under}</details>
              : <p id={targetId(item.id)} tabIndex={-1}>{text}</p>}
          </li>
        )
      })}
    </ol>
  )
}
