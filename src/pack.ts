// A pack is one course's steps, as data. Wording belongs here, never in components.
import { CAUSE, ENTERING, HPS, LISTED, NEEDS_FIRST, OBJECTIVE, OUTLINED, factorCounts, REQUIRED_BY, SENTENCE, single, WITHIN, type Kind, type Project, type Review } from './model'

/** Guidance shown beside a field or section. `source` says where the course materials state it. */
export type Hint = { text: string; source: string }

/** Something the course says about how an answer starts. `unless` is text that makes it fine. */
export type Check = { starts: string[]; unless?: string; say: string }

/**
 * Neighbors with the same `group` sit under it as a heading. `na` is the answer for a field that doesn't apply.
 * A field with `when` is only asked for those answers to other fields, and `depth` is how far under them it sits.
 * A hint without a source comes from the form the section is made from.
 */
type FieldBase = {
  id: string; label: string; hints?: FieldHint[]; group?: string; na?: string; checks?: Check[]
  when?: Record<string, string[]>; depth?: number
}
type FieldHint = { text: string; source?: string }
export type FieldDef = FieldBase &
  (
    // `keeps` is an earlier field whose text this one starts from. `aid` shows fields of the objective as a hint.
    | { type: 'text' | 'longtext'; keeps?: string; aid?: { say: string; fields: string[] } }
    | { type: 'choice'; options: { id: string; label: string }[]; stack?: boolean }
    // Rows of one or two columns. `order` lets them be moved, and `atLeast` says how many are needed, `{n}`: the most lines in one row of the list `of`.
    | { type: 'list'; columns: string[]; add: string; order?: boolean; atLeast?: { of: string; say: string } }
    // Where a path ends. `open` is the text of a link to the objective, and `more` what only the form says.
    | { type: 'note'; open?: string; more?: string }
    | { type: 'needed' } // the tasks that need this KSA, worked out
    | { type: 'tasks' } // which tasks a KSA is trained within
    | { type: 'carried'; from: { kind: Kind; field: string } } // written in an earlier step, only shown here
  )

/** Checks the course states outright. A section has a check when it gives the wording for it. */
export type Rules = { answered?: string; notOneWord?: string }

/** A section with `skip` isn't needed once that field of the project's one item of this kind is answered that way. */
type SectionBase = { id: string; title: string; intro?: string; hints?: Hint[]; skip?: { kind: Kind; field: string; is: string } }
export type Section = SectionBase &
  (
    | { type: 'form'; kind: Kind; fields: FieldDef[]; rules?: Rules } // fields of the project's one item of this kind
    | { type: 'outline' } // tasks, steps and decisions
    | { type: 'ksas' } // KSAs for each outline line, one line at a time
    | { type: 'ksaList' } // every unique KSA, with the lines that need it
    | { type: 'relationships' } // what must be learned before each task and KSA
    // Which of them entering students already have. `partly` is still trained, and `note` asks for the split.
    | { type: 'prerequisites'; question: string; yes: string; partly: string; no: string; note: string; labels: LineLabels }
    // One objective for each task, or each KSA, that will be trained. Its fields include `performance` and `text`.
    | { type: 'objectives'; of: 'task' | 'ksa'; noun: string; fields: FieldDef[]; empty: string; partly: string; undecided: string; training?: TrainingDef }
    // A test or a practice for each task, or each KSA. `objectives` is the section they are written from.
    | {
        type: 'worksheet'; kind: 'test' | 'practice'; of: 'task' | 'ksa'; noun: string; objectives: string; objective: string
        fields: FieldDef[]; empty: string; undecided?: string; taught?: string; lines?: string
      }
    // A task analysis for each KSA that is trained by itself.
    | { type: 'ksaOutlines'; objectives: string; objective: string; label: string; help: string; empty: string; undecided?: string }
    // What affects performance, as a diagram of six factors with questions to answer about each.
    | HpsDef
    // The performances that show a goal is met, with the vague ones broken down.
    | { type: 'goalList'; goal: string; words: GoalWords }
    // The same performances one at a time: a full sentence for each, and what happens next with it.
    | { type: 'sentences'; noun: string; fields: FieldDef[]; empty: string }
  )

export type Factor = { id: string; title: string; questions: string[] }
/** The factors stand in the diagram as its corners are named, and `flow` holds the words between them. */
export type HpsDef = {
  type: 'hps'; noun: string; factors: Factor[]
  spots: { input: string; output: string; consequences: string; capacity: string; skill: string; feedback: string }
  flow: { input: string; performer: string; output: string; consequences: string; feedback: string }
  yes: string; no: string; cause: string; solution: string
}
/** What a line of the goal's list is called, and one that is too vague to see. */
export type GoalWords = { line: string; vague: string; help: string; first: string; add: string; under: string; addUnder: string }

/** Whether a KSA is trained by itself. `split` asks which part goes where, and `before` lists the other tasks that need it. */
export type TrainingDef = {
  question: string; unsure: string; own: string; within: string; which: string; split: string; before: string
  /** Shown when every KSA is unsure. */
  allUnsure?: string
}

/** The words above and below the line in the hierarchy, and the tag on an item that is partly below it. */
export type LineLabels = { above: string; below: string; partly: string }

/** What the finished page shows, top to bottom. */
export type DocPart =
  | { type: 'heading'; text: string }
  | { type: 'field'; kind: Kind; field: string; label: string }
  | { type: 'fields'; section: string; titled?: boolean } // every field of one of this step's form sections, under its title or not
  | { type: 'outline'; ksas: boolean }
  | { type: 'objectives'; section: string } // every objective of one of this step's sections
  | { type: 'worksheet'; section: string; noun: string; lead: Lead[]; units?: { own: string; within: string } } // every test or practice of a section, or the form that is one
  | { type: 'ksaOutlines'; section: string; noun: string }
  | { type: 'hierarchy'; line?: LineLabels } // the drawing, with or without the prerequisite line
  | { type: 'hps'; section: string }
  | { type: 'goalList'; section: string }
  | { type: 'sentences'; section: string }

/** What each test or practice starts with: the first of these fields that is written. */
export type Lead = { label: string; fields: string[] }

export type StepDef = {
  id: string
  title: string
  summary: string
  sections: Section[]
  document: { title: string; parts: DocPart[] }
}

export type Pack = { id: string; title: string; steps: StepDef[] }

/** The one way the app reads hints, so another source of hints could be added here later. */
export function hintsFor<T extends FieldHint>(def: { hints?: T[] }): T[] {
  return def.hints ?? []
}

/** Fields in runs that share a group. */
export function grouped(fields: FieldDef[]): { group: string | undefined; fields: FieldDef[] }[] {
  const runs: { group: string | undefined; fields: FieldDef[] }[] = []
  for (const f of fields) {
    if (runs.length && runs.at(-1)!.group === f.group) runs.at(-1)!.fields.push(f)
    else runs.push({ group: f.group, fields: [f] })
  }
  return runs
}

const plain = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** What the course says about an answer that starts this way, if anything. */
export function problemWith(field: FieldDef, value: string): string | undefined {
  return field.checks?.find((c) =>
    new RegExp(`^\\s*(to\\s+)?(${c.starts.map(plain).join('|')})\\b`, 'i').test(value) && !(c.unless && value.includes(c.unless)),
  )?.say
}

/** What a form field shows, which for a carried one is written elsewhere. */
export function valueOf(p: Project, kind: Kind, field: FieldDef): string {
  const found = field.type === 'carried' && field.from.field === HPS && single(p, field.from.kind)
  if (found) return factorCounts(found)
  const [from, id] = field.type === 'carried' ? [field.from.kind, field.from.field] : [kind, field.id]
  return single(p, from)?.values[id] ?? ''
}

/** The step with the sections this project needs. What was written in the others is kept, unseen. */
export function needed(p: Project, step: StepDef): StepDef {
  return { ...step, sections: step.sections.filter(({ skip }) => !skip || single(p, skip.kind)?.values[skip.field] !== skip.is) }
}

/** Whether a section is the place to settle this review. */
export function settles(section: Section, { item, link }: Review): boolean {
  switch (section.type) {
    case 'form':
      return section.kind === item.kind && section.fields.some((f) => f.id === link.field)
    case 'outline':
      return false
    case 'ksas':
    case 'ksaList':
      return link.field === REQUIRED_BY
    case 'relationships':
      return link.field === NEEDS_FIRST
    case 'prerequisites':
      return link.field === ENTERING
    case 'worksheet':
      return item.kind === section.kind && item.values.of === section.of
    case 'ksaOutlines':
      return link.field === OUTLINED
    case 'hps':
      return link.field === CAUSE
    case 'goalList':
      return link.field === LISTED
    case 'sentences':
      return link.field === SENTENCE
    case 'objectives':
      return item.kind === 'objective' && item.values.of === section.of && (link.field === OBJECTIVE || link.field === WITHIN)
  }
}
