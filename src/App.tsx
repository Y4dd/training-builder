import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { KsaDeriver, KsaList } from './Ksas'
import { blankProject, parseProject, reviews, setValue, type Kind, type Project, type Review } from './model'
import { OutlineEditor } from './OutlineEditor'
import { hintsFor, type DocPart, type FieldDef, type Hint, type Pack, type Section, type StepDef } from './pack'
import { packFor, packs } from './packs'
import { sampleProject } from './sample'
import { StepDocument } from './StepDocument'
import { exportFile } from './storage'
import { useProject } from './useProject'
import './app.css'

type Update = (fn: (p: Project) => Project) => void
type Page = { step: StepDef; section: Section | null; href: string; title: string }

/** Each step's sections in order, then its finished page. */
function pagesOf(pack: Pack): Page[] {
  return pack.steps.flatMap((step) => [
    ...step.sections.map((section) => ({ step, section, href: `#/${step.id}/${section.id}`, title: section.title })),
    { step, section: null, href: `#/${step.id}`, title: 'Read the page' },
  ])
}

/** Where a part of a finished page is written, which can be an earlier step. */
function ownerOf(pages: Page[], part: DocPart): Page | undefined {
  return pages.find(({ section: s }) =>
    part.type === 'field'
      ? s?.type === 'form' && s.kind === part.kind && s.fields.some((f) => f.id === part.field)
      : s?.type === part.type,
  )
}

function onHash(changed: () => void) {
  window.addEventListener('hashchange', changed)
  return () => window.removeEventListener('hashchange', changed)
}

function kindsIn(section: Section): Kind[] {
  if (section.type === 'form') return [section.kind]
  return section.type === 'outline' ? ['task', 'step', 'decision'] : ['ksa']
}

/** Counts items, not links: one KSA can have several changed lines. */
const toReview = (list: Review[]) => `${new Set(list.map((r) => r.item.id)).size} to review`

function download(project: Project) {
  const { name, text } = exportFile(project)
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function App() {
  const { project, problem, undoLabel, update, undo, open } = useProject()
  const [fileProblem, setFileProblem] = useState<string | null>(null)
  const [waiting, setWaiting] = useState<Project | null>(null)

  const start = (next: Project) => {
    open(next)
    setWaiting(null)
    location.hash = pagesOf(packFor(next.packId))[0]!.href
  }
  const openFile = async (file: File) => {
    try {
      const next = parseProject(await file.text())
      setFileProblem(null)
      if (project) setWaiting(next)
      else start(next)
    } catch (error) {
      setFileProblem((error as Error).message)
    }
  }
  const newProject = () => blankProject(packs[0]!.id)

  const notices = [problem, fileProblem].filter(Boolean).map((text) => (
    <p key={text} role="alert" className="notice no-print">{text}</p>
  ))

  if (!project) {
    return (
      <main className="start">
        <h1>Training builder</h1>
        <p>
          Build a training one step at a time. What you write in one step is carried into the next, and each step ends
          in a page you can read, print or share.
        </p>
        {notices}
        <div className="start-actions">
          <button className="primary" onClick={() => start(newProject())}>Start a training</button>
          <OpenFile onFile={openFile} />
          <button className="button" onClick={() => start(sampleProject(packs[0]!.id))}>Look at a sample</button>
        </div>
        <p className="muted small">Your work stays in this browser. Export it to keep a copy or move it.</p>
      </main>
    )
  }

  return (
    <>
      <header className="bar no-print">
        <label className="bar-name">
          <span className="visually-hidden">Project name</span>
          <input value={project.name} onChange={(e) => update((p) => ({ ...p, name: e.target.value }))} />
        </label>
        <div className="bar-actions">
          <button className="quiet" onClick={() => download(project)}>Export</button>
          <OpenFile quiet onFile={openFile} />
          <button className="quiet" onClick={() => setWaiting(newProject())}>New</button>
        </div>
      </header>
      {notices}
      <Workspace project={project} update={update} />
      <div className="undo no-print" role="status">
        {undoLabel && (
          <p>
            <span>{undoLabel}</span>
            <button className="button" onClick={undo}>Undo</button>
          </p>
        )}
      </div>
      {waiting && (
        <ReplaceDialog
          name={project.name}
          onCancel={() => setWaiting(null)}
          onReplace={() => start(waiting)}
          onExport={() => {
            download(project)
            start(waiting)
          }}
        />
      )}
    </>
  )
}

function OpenFile({ onFile, quiet }: { onFile: (file: File) => void; quiet?: boolean }) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <button className={quiet ? 'quiet' : 'button'} onClick={() => input.current!.click()}>
        {quiet ? 'Import' : 'Open a project file'}
      </button>
      <input
        ref={input}
        type="file"
        accept=".json,application/json"
        aria-label="Project file"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = '' // so choosing the same file again still counts
          if (file) onFile(file)
        }}
      />
    </>
  )
}

function ReplaceDialog(props: { name: string; onCancel: () => void; onReplace: () => void; onExport: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => dialog.current!.showModal(), [])
  return (
    <dialog ref={dialog} className="replace" aria-labelledby="replace-title" onClose={props.onCancel}>
      <h2 id="replace-title">Replace “{props.name}”?</h2>
      <p>This browser keeps one project. Without an export, the one that is open now is gone for good.</p>
      <div className="replace-actions">
        <button className="primary" onClick={props.onExport}>Export it, then replace</button>
        <button className="button" onClick={props.onReplace}>Replace without exporting</button>
        <button className="button" onClick={props.onCancel}>Cancel</button>
      </div>
    </dialog>
  )
}

function Workspace({ project, update }: { project: Project; update: Update }) {
  const pack = packFor(project.packId)
  const pages = pagesOf(pack)
  const hash = useSyncExternalStore(onHash, () => location.hash)
  const at = Math.max(0, pages.findIndex((p) => p.href === hash))
  const { step, section, href, title } = pages[at]!
  const [before, after] = [pages[at - 1], pages[at + 1]]

  const heading = useRef<HTMLHeadingElement>(null)
  const shown = useRef(href)
  useEffect(() => {
    document.title = `${title} · ${step.title}`
    if (shown.current === href) return
    shown.current = href
    window.scrollTo(0, 0)
    heading.current?.focus({ preventScroll: true })
  }, [href, title, step.title])

  const flagged = reviews(project)
  const pageLink = (page: Page, children: ReactNode, className?: string) => (
    <a href={page.href} className={className} aria-current={page.href === href ? 'page' : undefined}>{children}</a>
  )
  const steps = (
    <ol className="steps">
      {pack.steps.map((s) => {
        const mine = flagged.filter((r) => s.sections.some((x) => kindsIn(x).includes(r.item.kind)))
        return (
          <li key={s.id}>
            <span className="steps-title">{s.title}</span>
            {mine.length > 0 && <span className="steps-review">{toReview(mine)}</span>}
            <ul>
              {pages.filter((p) => p.step === s).map((p) => <li key={p.href}>{pageLink(p, p.title)}</li>)}
            </ul>
          </li>
        )
      })}
    </ol>
  )

  return (
    <div className="workspace">
      <nav className="side no-print" aria-label="Steps">{steps}</nav>
      <details className="side-narrow no-print" key={href}>
        <summary>
          {step.title}: {title}
          {flagged.length > 0 && <> <span className="steps-review">{toReview(flagged)}</span></>}
        </summary>
        <nav aria-label="All steps">{steps}</nav>
      </details>
      <main className={section ? 'page' : 'page page-read'}>
        {section ? (
          <>
            <div className="page-head">
              <h1 ref={heading} tabIndex={-1}>{section.title}</h1>
              {section.intro && <p>{section.intro}</p>}
            </div>
            <Hints key={href} hints={hintsFor(section)} />
            <div className="page-body">
              <SectionBody section={section} project={project} update={update} />
            </div>
          </>
        ) : (
          <div className="page-body">
            <h1 ref={heading} tabIndex={-1} className="visually-hidden">{step.title}: finished page</h1>
            <StepDocument
              key={step.id}
              project={project}
              step={step}
              onEdit={(part) => { location.hash = (ownerOf(pages, part) ?? pages[0]!).href }}
            />
          </div>
        )}
        <div className="pager no-print">
          {before && pageLink(before, `Back: ${before.title}`, 'button')}
          {after && pageLink(after, `Next: ${after.section ? after.title : 'read the page'}`, 'primary')}
        </div>
      </main>
    </div>
  )
}

function SectionBody({ section, project, update }: { section: Section; project: Project; update: Update }) {
  switch (section.type) {
    case 'form': {
      const item = project.items.find((i) => i.kind === section.kind)
      if (!item) return null
      return (
        <div className="form">
          {section.fields.map((field) => (
            <Field
              key={field.id}
              field={field}
              value={item.values[field.id] ?? ''}
              onChange={(value) => update((p) => setValue(p, item.id, field.id, value))}
            />
          ))}
        </div>
      )
    }
    case 'outline':
      return <OutlineEditor project={project} update={update} />
    case 'ksas':
      return <KsaDeriver project={project} update={update} />
    case 'ksaList':
      return <KsaList project={project} update={update} readBack={section.readBack} />
  }
}

function Field({ field, value, onChange }: { field: FieldDef; value: string; onChange: (value: string) => void }) {
  const id = `field-${field.id}`
  const hints = hintsFor(field)
  const props = { id, value, 'aria-describedby': hints.length ? `${id}-hints` : undefined }
  return (
    <div className="field">
      <label htmlFor={id}>{field.label}</label>
      {hints.length > 0 && (
        <ul id={`${id}-hints`} className="field-hints">
          {hints.map((h) => <li key={h.text}>{h.text} <Source hint={h} /></li>)}
        </ul>
      )}
      {field.type === 'longtext' ? (
        <textarea {...props} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input {...props} onChange={(e) => onChange(e.target.value)} />
      )}
    </div>
  )
}

function Source({ hint }: { hint: Hint }) {
  return <cite className="source">{hint.source}</cite>
}

function Hints({ hints }: { hints: Hint[] }) {
  // Beside the work when there is room, folded above it when there isn't.
  const [open] = useState(() => window.matchMedia?.('(min-width: 75rem)').matches ?? false)
  if (!hints.length) return null
  return (
    <details className="hints" open={open}>
      <summary>Guidance</summary>
      <ul>{hints.map((h) => <li key={h.text}>{h.text} <Source hint={h} /></li>)}</ul>
    </details>
  )
}
