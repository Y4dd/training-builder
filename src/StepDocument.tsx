import { Fragment, useEffect, useId, useRef, type ReactNode } from 'react'
import { enteringOf, members, nameOf } from './hierarchy'
import { HierarchyDrawing } from './HierarchyDrawing'
import { childrenOf, ksaLabel, ksasFor, reviews, single, type Project } from './model'
import { settles, valueOf, type DocPart, type StepDef } from './pack'
import './document.css'

const EMPTY = 'Not written yet'
const targetId = (taskId: string) => `doc-${taskId}`

/** The buttons don't use links to #ids because the shell routes on the hash. */
function jumpTo(taskId: string) {
  const title = document.getElementById(targetId(taskId))!
  if (title.parentElement instanceof HTMLDetailsElement) title.parentElement.open = true
  title.focus({ preventScroll: true })
  title.scrollIntoView()
}

export function StepDocument({ project, step, onEdit }: {
  project: Project
  step: StepDef
  onEdit: (part: DocPart) => void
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

  const unwritten = (part: DocPart, what: string) => (
    <div className="doc-unwritten">
      <span className="no-print">{EMPTY}</span>
      <button className="quiet no-print" onClick={() => onEdit(part)}>
        Write it<span className="visually-hidden">: {what}</span>
      </button>
    </div>
  )

  const show = (part: DocPart): ReactNode => {
    if (part.type === 'fields') {
      const section = step.sections.find((s) => s.id === part.section)
      return section?.type === 'form' && section.fields.map((f) => (
        <Fragment key={f.id}>{show({ type: 'field', kind: section.kind, field: f.id, label: f.label })}</Fragment>
      ))
    }
    if (part.type === 'hierarchy') {
      if (!tasks.length) return unwritten({ type: 'outline', ksas: false }, 'outline')
      const partly = members(project).filter((i) => part.line && enteringOf(i) === 'partly')
      return (
        <div className="doc-hierarchy">
          {pending.length > 0 && <p><NeedsReview /></p>}
          <HierarchyDrawing project={project} line={part.line} />
          {partly.length > 0 && (
            <dl className="doc-field">
              {partly.map((i) => (
                <Fragment key={i.id}>
                  <dt>{nameOf(i)} ({part.line!.partly})</dt>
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
    const value = (field ? valueOf(project, part.kind, field) : (item?.values[part.field] ?? '')).trim()
    return (
      <dl className="doc-field">
        <dt>{part.label}</dt>
        <dd>
          {value || unwritten(part, part.label)}
          {pending.some((r) => r.item === item && r.link.field === part.field) && <NeedsReview />}
        </dd>
      </dl>
    )
  }

  return (
    <article className="doc-page" ref={page}>
      <div className="doc-layout">
        <header className="doc-head">
          <h2 className="doc-title">{title}</h2>
          <p>{project.name}</p>
          <button className="button no-print" onClick={() => window.print()}>Print or save as PDF</button>
        </header>
        {tasks.length > 0 && parts.some((p) => p.type === 'outline') && (
          <nav className="doc-contents no-print" aria-labelledby={contentsTitle}>
            <h3 id={contentsTitle}>On this page</h3>
            <ol>
              {tasks.map((t) => (
                <li key={t.id}>
                  <button className="quiet" onClick={() => jumpTo(t.id)}>{t.values.text?.trim() || EMPTY}</button>
                </li>
              ))}
            </ol>
          </nav>
        )}
        <div className="doc-body">
          {parts.map((part, i) => <Fragment key={i}>{show(part)}</Fragment>)}
        </div>
      </div>
    </article>
  )
}

function NeedsReview() {
  return <> <span className="doc-review no-print">Needs review</span></>
}

/** Mirrors mark(): the type attribute, unlike a CSS rule, also survives being copied elsewhere. */
const NUMBERING = ['1', 'a', 'i'] as const

function Lines({ project, ksas, flagged, parent, depth = 0 }: {
  project: Project
  ksas: boolean
  flagged: Set<string>
  parent?: string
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
            {item.values.text?.trim() || <span className="doc-unwritten"><span className="no-print">{EMPTY}</span></span>}
            {flagged.has(item.id) && <NeedsReview />}
          </>
        )
        const under = (
          <>
            {needs.length > 0 && (
              <ul className="doc-ksas">
                {needs.map((k) => <li key={k.id}>{ksaLabel(k)}{flagged.has(k.id) && <NeedsReview />}</li>)}
              </ul>
            )}
            <Lines project={project} ksas={ksas} flagged={flagged} parent={item.id} depth={depth + 1} />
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
