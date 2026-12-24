import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { hasCause, sayFactors } from './analysis'
import { GoalList, Hps, Sentences } from './AnalysisSteps'
import { Follows, Groups, Source } from './Field'
import { Icon, ICONS } from './Icon'
import { KsaDeriver, KsaList } from './Ksas'
import { Prerequisites, Relationships } from './HierarchySteps'
import { blankProject, childrenOf, describe, HPS, isAbout, ksas, link, markReviewed, projectName, parseProject, reviews, setValue, single, UNTITLED, type Item, type Project, type Review } from './model'
import { Objectives } from './ObjectiveSteps'
import { OutlineEditor } from './OutlineEditor'
import { hintsFor, needed, settles, valueOf, type FieldDef, type Hint, type Section, type StepDef } from './pack'
import { packFor, packs } from './packs'
import { isComplete, progressOf, type Count } from './progress'
import { ReviewNote } from './ReviewNote'
import { sampleProject } from './sample'
import { StepDocument, type Written } from './StepDocument'
import { exportFile, keepPlace, lastPlace } from './storage'
import { useProject, type Update } from './useProject'
import type { Memory } from './Walker'
import { asked, isAnswered } from './worksheets'
import { Carried, KsaOutlines, Question, Worksheets, type Home } from './WorksheetSteps'
import './app.css'

type Page = { step: StepDef; section: Section | null; href: string; title: string }

/** Each step's sections in order, then its finished page. */
function pagesOf(steps: StepDef[]): Page[] {
  return steps.flatMap((step) => [
    ...step.sections.map((section) => ({ step, section, href: `#/${step.id}/${section.id}`, title: section.title })),
    { step, section: null, href: `#/${step.id}`, title: `${step.document.title} page` },
  ])
}

/** A field that is only shown here is written where it was carried from. */
function written<T extends Written>(pages: Page[], part: T): T {
  if (part.type !== 'field') return part
  const fields = pages.flatMap(({ section: s }) => (s?.type === 'form' && s.kind === part.kind ? s.fields : []))
  const field = fields.find((f) => f.id === part.field)
  return field?.type === 'carried' ? { ...part, kind: field.from.kind, field: field.from.field } : part
}

/** Where it is said how each KSA is trained. */
const trainingPage = (pages: Page[]) => pages.find(({ section: s }) => s?.type === 'worksheet' && s.kind === 'test' && s.of === 'ksa')

/** Where a part of a finished page is written, which can be an earlier step. */
function ownerOf(pages: Page[], part: Written): Page | undefined {
  if (part.type === 'training') return trainingPage(pages)
  return pages.find(({ section: s }) =>
    part.type === 'field'
      ? s?.type === 'form' && s.kind === part.kind && s.fields.some((f) => f.id === part.field)
      : 'section' in part
        ? s?.id === part.section && s.type === part.type
        : s?.type === (part.type === 'hierarchy' ? 'prerequisites' : part.type),
  )
}

/** Where a changed source is settled, and the id of the field, line or box there. */
function placeOf(pages: Page[], r: Review): { page: Page; id: string } | undefined {
  const page = pages.find((p) => p.section && settles(p.section, r))
  if (!page) return undefined
  const section = page.section!
  const { type } = section
  if (section.type === 'hps') return { page, id: section.factors.find((f) => hasCause(section, f, r.item.values))?.id ?? '' }
  const about = r.item.links.find(isAbout)?.to // an objective, test or practice is shown at its task or KSA
  return { page, id: type === 'form' ? r.link.field : type === 'ksas' ? r.link.to : about ?? r.item.id }
}

function onHash(changed: () => void) {
  window.addEventListener('hashchange', changed)
  return () => window.removeEventListener('hashchange', changed)
}

const focusTitle = () => document.querySelector('h1')?.focus()

const UNDO_KEY = /mac/i.test(navigator.platform) ? '⌘Z' : 'Ctrl+Z'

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
  const { project, problem, offer, update, undo, dismiss, open } = useProject()
  const [fileProblem, setFileProblem] = useState<string | null>(null)
  const [waiting, setWaiting] = useState<Project | null>(null)
  const beforeUndo = useRef<Element | null>(null)

  const start = (next: Project) => {
    flushSync(() => {
      open(next)
      setWaiting(null)
    })
    location.hash = pagesOf(packFor(next.packId).steps)[0]!.href
    focusTitle()
  }
  /** Undoes, then goes to what came back if it is on this page. */
  const takeBack = () => {
    const now = new Map(project!.items.map((i) => [i.id, i]))
    const was = offer!.project.items
    const back = was.find((i) => !now.has(i.id)) ?? was.find((i) => describe(i) !== describe(now.get(i.id)!))
    const at = document.activeElement
    const from = at?.closest('main') ? at : beforeUndo.current // the offer has the keyboard when its button was pressed
    flushSync(undo)
    const row = back && (document.getElementById(`outline-${back.id}`) ?? document.getElementById(`ksa-${back.id}`))?.closest('li')
    if (row) row.focus()
    // A row of a list has no id to find it by, and lines pasted above one leave it as it was, but the keyboard was left beside them.
    else if (from?.isConnected && from.closest('.rows, .outline-list')) (from as HTMLElement).focus()
    else document.querySelector('h1')?.focus({ preventScroll: true })
  }

  useEffect(() => {
    if (!offer || waiting) return
    const onKey = (e: KeyboardEvent) => {
      // Typing in any other field changes the project, which ends the offer, so there is none of it to undo first.
      const drafting = e.target instanceof Element && e.target.matches('.ksa-add input:not([type="radio"])')
      if (drafting || e.shiftKey || e.altKey || !(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z') return
      e.preventDefault()
      takeBack()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const openFile = async (file: File) => {
    try {
      const next = parseProject(await file.text())
      setFileProblem(null)
      if (project) setWaiting(next)
      else start(next)
    } catch (error) {
      setFileProblem(`${(error as Error).message} Choose a .json file that Export made. Your open project has not changed.`)
    }
  }
  const newProject = () => blankProject(packs[0]!.id)

  const notices = (
    <>
      {problem && <div role="alert" className="notice no-print"><p><Icon d={ICONS.warn} />{problem}</p></div>}
      {fileProblem && (
        <div role="alert" className="notice no-print">
          <p><Icon d={ICONS.warn} />{fileProblem}</p>
          <button
            className="button"
            onClick={() => {
              flushSync(() => setFileProblem(null))
              focusTitle()
            }}
          >
            Dismiss
          </button>
        </div>
      )}
    </>
  )

  if (!project) {
    return (
      <main className="start">
        <h1 tabIndex={-1}>Training builder</h1>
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
        <p className="muted">Your work stays in this browser. Export it to keep a copy or move it.</p>
      </main>
    )
  }

  return (
    <>
      <button className="button skip no-print" onClick={focusTitle}>Skip to the work</button>
      <header className="bar no-print">
        <span className="bar-brand">Training builder</span>
        <button className="quiet bar-project" popoverTarget="project-menu">
          <span>{projectName(project) || UNTITLED}</span><Icon d={ICONS.down} />
        </button>
        <div className="project-menu" id="project-menu" popover="auto">
          <label>
            <span>Project name</span>
            <input value={project.name === UNTITLED ? '' : project.name} placeholder={projectName(project) || UNTITLED} onChange={(e) => update((p) => ({ ...p, name: e.target.value }))} />
          </label>
          <OpenFile menu="project-menu" onFile={openFile} />
          <button className="quiet" popoverTarget="project-menu" popoverTargetAction="hide" onClick={() => setWaiting(newProject())}>New training</button>
        </div>
        {!problem && <p className="bar-saved">Saved<span> in this browser</span></p>}
        <button className="quiet" onClick={() => download(project)}>Export</button>
      </header>
      {notices}
      <Workspace key={single(project, 'performance')?.id} project={project} update={update} />
      <div
        className="undo no-print"
        role="status"
        onFocus={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) beforeUndo.current = e.relatedTarget
        }}
      >
        {offer && (
          <p>
            <span>{offer.label}</span>
            <button className="button" onClick={takeBack}>Undo <kbd aria-hidden="true">{UNDO_KEY}</kbd></button>
            <button
              className="quiet"
              aria-label="Dismiss"
              onClick={() => {
                flushSync(dismiss)
                const from = beforeUndo.current?.isConnected ? beforeUndo.current : document.querySelector('h1')
                if (from instanceof HTMLElement) from.focus({ preventScroll: true })
              }}
            >
              <Icon d={ICONS.close} />
            </button>
          </p>
        )}
      </div>
      {waiting && (
        <ReplaceDialog
          name={projectName(project) || UNTITLED}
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

/** `menu` is the menu it sits in, which closes first. */
function OpenFile({ onFile, menu }: { onFile: (file: File) => void; menu?: string }) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <button
        className={menu ? 'quiet' : 'button'}
        {...(menu && { popoverTarget: menu, popoverTargetAction: 'hide' })}
        onClick={() => input.current!.click()}
      >
        Open a project file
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
        <button className="button danger" onClick={props.onReplace}>Replace without exporting</button>
        {/* Closing it, rather than only removing it, sends the keyboard back to where it was. */}
        <button className="button" onClick={() => dialog.current!.close()}>Cancel</button>
      </div>
    </dialog>
  )
}

function Workspace({ project, update }: { project: Project; update: Update }) {
  const pack = packFor(project.packId)
  const all = pack.steps.map((s) => needed(project, s))
  const pages = pagesOf(all)
  const hash = useSyncExternalStore(onHash, () => location.hash)
  const [left] = useState(lastPlace) // read once, or another tab would move this one
  const at = Math.max(0, pages.findIndex((p) => p.href === (hash || left)))
  const { step, section, href, title } = pages[at]!
  // A step that turned out not to be needed has nothing on its page worth stopping for.
  const cut = section && step.sections.length < pack.steps.find((s) => s.id === step.id)!.sections.length
  const [before, after] = [pages[at - 1], pages[cut && !pages[at + 1]?.section ? at + 2 : at + 1]]

  const memories = useRef<Record<string, Memory>>({})
  const [visit, setVisit] = useState(0)
  const heading = useRef<HTMLHeadingElement>(null)
  const shown = useRef(href)
  const target = useRef<{ href: string; id: string } | null>(null)

  /** Opens a section at one field, line or box, or at a `field` of one. */
  const openAt = (page: Page, id: string, field = id) => {
    memories.current[page.href] = { ...memories.current[page.href], place: { id, at: 0 } }
    target.current = { href: page.href, id: field }
    setVisit((n) => n + 1) // the section may already be the open one
    location.hash = page.href
  }

  useEffect(() => keepPlace(href), [href])

  useEffect(() => {
    document.title = `${title} · ${step.title}`
    const to = target.current
    if (to && to.href !== href) return // on its way there
    if (!to && shown.current === href) return
    target.current = null
    shown.current = href
    window.scrollTo(0, 0)
    const place = to && ([`field-${to.id}`, `outline-${to.id}`, `ksa-${to.id}`, `note-${to.id}`].map((id) => document.getElementById(id)).find(Boolean)
      || document.querySelector<HTMLElement>('.walk-title h2'))
    if (place) {
      place.focus({ preventScroll: true })
      place.scrollIntoView({ block: 'center' })
    } else heading.current?.focus({ preventScroll: true })
  }, [href, visit, title, step.title])

  const flagged = reviews(project)
  /** Counts items, not links: one KSA can have several changed lines. */
  const reviewsIn = (s: StepDef) => new Set(flagged.filter((r) => s.sections.some((x) => settles(x, r))).map((r) => r.item.id)).size
  const toReview = all.reduce((sum, s) => sum + reviewsIn(s), 0)
  const count = section && progressOf(project, section)
  const finished = section && !flagged.some((r) => settles(section, r))
    && (section.type === 'ksaList' ? ksas(project).length > 0 : !count || isComplete(count))
  const current = (page: Page) => (page.href === href ? 'page' : undefined)

  const openFirst = (s: StepDef) => {
    const places = flagged.flatMap((r) => placeOf(pages, r) ?? []).filter(({ page }) => page.step === s)
    const first = places.sort((a, b) => pages.indexOf(a.page) - pages.indexOf(b.page))[0]
    if (first) openAt(first.page, first.id)
  }

  const steps = (
    <ol className="steps">
      {all.map((s, n) => {
        const mine = pages.filter((p) => p.step === s)
        const review = reviewsIn(s)
        const counts = s.sections.flatMap((x) => progressOf(project, x) ?? [])
        const total = counts.reduce((sum, c) => ({ done: sum.done + c.done, total: sum.total + c.total }), { done: 0, total: 0 })
        return (
          <li key={s.id}>
            <a href={mine[0]!.href} aria-current={s === step ? 'step' : undefined}>
              <Mark done={isComplete(total) && !review}>{n + 1}</Mark>
              <span className="steps-title">{s.title}</span>
              {s !== step && !review && <Progress count={total} />}
            </a>
            {review > 0 && (
              <button className="steps-review" onClick={() => openFirst(s)}>
                <Icon d={ICONS.flag} />{review}<span className="visually-hidden"> to review in {s.title}</span>
              </button>
            )}
            {s === step && (
              <ul>
                {mine.map((p) => {
                  const c = p.section && progressOf(project, p.section)
                  return (
                    <li key={p.href}>
                      <a href={p.href} aria-current={current(p)}>
                        <Mark done={!!c && isComplete(c) && !flagged.some((r) => settles(p.section!, r))}>{!p.section && <Icon d={ICONS.page} />}</Mark>
                        <span>{p.title}</span>
                        {c && p.href !== href && <Progress count={c} started={total.done > 0} />}
                      </a>
                    </li>
                  )
                })}
              </ul>
            )}
          </li>
        )
      })}
    </ol>
  )
  const long = section && ['objectives', 'worksheet', 'ksaOutlines', 'sentences'].includes(section.type) // answers written at length
  const walk = long || (section && ['ksas', 'relationships', 'prerequisites', 'hps'].includes(section.type))
  const wide = section?.type === 'outline' || section?.type === 'goalList'
  const guidance = section && <Hints key={href} hints={hintsFor(section)} beside={walk ? undefined : wide ? '96rem' : '75rem'} />
  const body = section && (
    <SectionBody
      key={`${href} ${visit}`}
      section={section}
      project={project}
      update={update}
      pages={pages}
      memory={(memories.current[href] ??= {})}
      guidance={guidance}
      after={after}
      openAt={openAt}
    />
  )
  return (
    <div className="workspace">
      <nav className="side no-print" aria-label="Steps">{steps}</nav>
      <details className="side-narrow no-print" key={`${href} ${visit}`}>
        <summary>
          {step.title}: {title}
          {toReview > 0 && <> <span className="steps-review">{toReview} to review</span></>}
        </summary>
        <nav aria-label="All steps">{steps}</nav>
      </details>
      <main className={walk ? `walk walk-${section.type}${long ? ' walk-wide' : ''}` : section ? `page page-${wide ? 'outline' : section.type}` : 'reading'}>
        {section ? (
          <>
            <div className="page-head">
              <h1 ref={heading} tabIndex={-1}>{section.title}</h1>
              {section.intro && <p>{section.intro}</p>}
              {section.type === 'form' && count && <p className="page-count" role="status">{count.done} of {count.total} answered</p>}
            </div>
            {walk ? body : <>{guidance}<div>{body}</div></>}
          </>
        ) : (
          <>
            <h1 ref={heading} tabIndex={-1} className="visually-hidden">{step.title}: finished page</h1>
            <StepDocument
              key={step.id}
              project={project}
              step={step}
              onEdit={(shown, id, field) => {
                const part = written(pages, shown)
                openAt(ownerOf(pages, part) ?? pages[0]!, id ?? (part.type === 'field' ? part.field : ''), field)
              }}
              onReview={(r) => {
                const place = placeOf(pages, r)
                if (place) openAt(place.page, place.id)
              }}
            />
          </>
        )}
        {!walk && (
          <div className="pager no-print">
            {before && <a href={before.href} className="button">Back: {before.title}</a>}
            {after && <a href={after.href} className={`pager-next ${finished ? 'primary' : 'button'}`}>Next: {after.section ? after.title : 'finished page'}</a>}
          </div>
        )}
      </main>
    </div>
  )
}

/** A tick once it is done, and until then its number or icon. */
function Mark({ done, children }: { done: boolean; children: ReactNode }) {
  return done
    ? <span className="steps-number is-done"><Icon d={ICONS.check} /><span className="visually-hidden">done</span></span>
    : <span className="steps-number" aria-hidden="true">{children}</span>
}

/** How many are done, for what is started and not finished. */
function Progress({ count, started }: { count: Count; started?: boolean }) {
  if (isComplete(count) || (!count.done && !started)) return null
  return (
    <span className="steps-count">
      <span aria-hidden="true">{count.done}/{count.total}</span>
      <span className="visually-hidden">{count.done} of {count.total} done</span>
    </span>
  )
}

type Form = Extract<Section, { type: 'form' }>

function SectionBody({ section, project, update, pages, memory, guidance, after, openAt }: {
  section: Section
  project: Project
  update: Update
  pages: Page[]
  memory: Memory
  guidance: ReactNode
  after: Page | undefined
  openAt: (page: Page, id: string, field?: string) => void
}) {
  const outlineHref = pages.find((p) => p.section?.type === 'outline')?.href
  const walk = { project, update, memory, guidance, after, outlineHref }
  /** Where the tasks or KSAs gone through here come from. */
  const sourceOf = (of: 'task' | 'ksa') => pages.find((p) => p.section?.type === (of === 'ksa' && childrenOf(project).length ? 'ksas' : 'outline'))
  const decide = trainingPage(pages)
  /** Where the objectives they are written from are. */
  const homeOf = (id: string): Home | undefined => {
    const page = pages.find((p) => p.section?.type === 'objectives' && p.section.id === id)
    return page && { href: page.href, title: page.title, open: (to, field) => openAt(page, to, field) }
  }
  const goalPage = pages.find((p) => p.section?.type === 'goalList')
  switch (section.type) {
    case 'hps': {
      const asks = pages.flatMap((p) => (p.section?.type === 'form' && p.section.kind === 'analysis' ? p.section.fields : []))
      return <Hps {...walk} def={section} labels={Object.fromEntries(asks.map((f) => [f.id, f.label]))} />
    }
    case 'goalList':
      return <GoalList section={section} project={project} update={update} home={pages.find((p) => p.section?.type === 'form' && p.section.kind === 'goal')} />
    case 'sentences':
      return <Sentences {...walk} section={section} source={goalPage} />
    case 'form': {
      const item = single(project, section.kind)
      return item && <FormSection section={section} item={item} project={project} update={update} pages={pages} />
    }
    case 'outline':
      return <OutlineEditor project={project} update={update} />
    case 'ksas':
      return <KsaDeriver {...walk} />
    case 'ksaList':
      return <KsaList project={project} update={update} />
    case 'relationships':
      return <Relationships {...walk} />
    case 'prerequisites': {
      const forms = pages.filter((p) => p.section?.type === 'form' && p.section.kind === 'tpop')
      const basis = forms.flatMap((p) => (p.section as Form).fields).filter((f) => f.type !== 'carried')
      const from = forms[0] && { href: forms[0].href, title: forms[0].step.title }
      return <Prerequisites {...walk} section={section} basis={basis} from={from} />
    }
    case 'objectives':
      return <Objectives {...walk} section={section} source={sourceOf(section.of)} />
    case 'worksheet':
      return <Worksheets {...walk} section={section} source={sourceOf(section.of)} home={homeOf(section.objectives)} decide={decide} />
    case 'ksaOutlines':
      return <KsaOutlines {...walk} section={section} source={sourceOf('ksa')} home={homeOf(section.objectives)} decide={decide} />
  }
}

function FormSection({ section, item, project, update, pages }: {
  section: Form
  item: Item
  project: Project
  update: Update
  pages: Page[]
}) {
  const { rules = {} } = section
  const fields = asked(section.fields, item.values)
  const blank = fields.filter((f) => f.type !== 'carried' && !isAnswered(f, item.values[f.id]))
  // What a hint can quote: the item that the carried text belongs to.
  const carried = section.fields.find((f) => f.type === 'carried')
  const objective = carried?.type === 'carried' ? single(project, carried.from.kind)?.values : undefined
  const pending = reviews(project).filter((r) => settles(section, r))
  const factors = pages.find((p) => p.section?.type === 'hps')?.section
  /** The answers about the factors are carried as counts. */
  const say = (field: FieldDef, text: string) => (text && field.type === 'carried' && field.from.field === HPS && factors?.type === 'hps' ? sayFactors(factors, text) : text)

  const write = (field: FieldDef, value: string, undo?: string) =>
    update((p) =>
      // What is written here rests on what was carried in, as it reads now.
      section.fields.reduce((q, f) => {
        const source = f.type === 'carried' && valueOf(q, section.kind, f).trim() && single(q, f.from.kind)
        return source ? link(q, item.id, f.id, source.id, f.from.field) : q
      }, setValue(p, item.id, field.id, value)),
    undo ? { undo } : undefined)

  return (
    <div className="form">
      <Groups fields={fields}>{(field) => {
        if (field.type !== 'carried') {
          const short = rules.notOneWord && /^\S+$/.test(item.values[field.id]?.trim() ?? '') ? rules.notOneWord : undefined
          return (
            <Follows key={field.id} depth={field.depth}>
              <Question field={field} fields={section.fields} values={item.values} objective={objective} problem={{ say: short }} onChange={(v, undo) => write(field, v, undo)} />
            </Follows>
          )
        }
        const { from } = field
        const home = from.field === HPS ? pages.find((p) => p.section === factors) : ownerOf(pages, { type: 'field', kind: from.kind, field: from.field, label: field.label })
        const found = pending.find((r) => r.link.field === field.id)
        const inside = (text: string) => say(field, text).replace(/“([^”]*)”/g, '‘$1’') // the note has quotation marks of its own
        const review = found && (from.field === HPS ? { ...found, was: inside(found.was), now: found.now && inside(found.now) } : found)
        return (
          <div key={field.id} id={`field-${field.id}`} tabIndex={-1} className="field">
            <Carried label={field.label} text={say(field, valueOf(project, section.kind, field))} home={home} />
            {review && (
              <ReviewNote
                review={review}
                subject={field.label.endsWith('?') ? `“${field.label}”` : field.label}
                about={section.title}
                onDone={() => {
                  update((p) => markReviewed(p, found!))
                  focusTitle()
                }}
              />
            )}
          </div>
        )
      }}</Groups>
      {rules.answered && blank[0] && (
        <div className="form-progress">
          <p className="muted">{rules.answered}</p>
          <button className="button" onClick={() => document.getElementById(`field-${blank[0]!.id}`)?.focus()}>
            Go to the first blank one
          </button>
        </div>
      )}
    </div>
  )
}

function Hints({ hints, beside }: { hints: Hint[]; beside: string | undefined }) {
  // Beside the work when there is room, folded when there isn't. One entry at a time never has it.
  const [open] = useState(() => beside !== undefined && window.matchMedia?.(`(min-width: ${beside})`).matches)
  if (!hints.length) return null
  return (
    <details className="hints" open={open}>
      <summary>Guidance</summary>
      <ul>{hints.map((h) => <li key={h.text}>{h.text} <Source hint={h} /></li>)}</ul>
    </details>
  )
}
