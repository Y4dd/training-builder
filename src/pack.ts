// A pack is one course's steps, as data. Wording belongs here, never in components.
import { ENTERING, NEEDS_FIRST, REQUIRED_BY, single, type Kind, type Project, type Review } from './model'

/** Guidance shown beside a field or section. `source` says where the course materials state it. */
export type Hint = { text: string; source: string }

type FieldBase = { id: string; label: string; hints?: Hint[] }
export type FieldDef = FieldBase &
  (
    | { type: 'text' | 'longtext' }
    | { type: 'carried'; from: { kind: Kind; field: string } } // written in an earlier step, only shown here
  )

/** Checks the course states outright. A section has a check when it gives the wording for it. */
export type Rules = { answered?: string; notOneWord?: string }

type SectionBase = { id: string; title: string; intro?: string; hints?: Hint[] }
export type Section = SectionBase &
  (
    | { type: 'form'; kind: Kind; fields: FieldDef[]; rules?: Rules } // fields of the project's one item of this kind
    | { type: 'outline' } // tasks, steps and decisions
    | { type: 'ksas' } // KSAs for each outline line, one line at a time
    // Every unique KSA, with the lines that need it. `readBack` shows a skill or ability in a sentence, at {text}.
    | { type: 'ksaList'; readBack?: string }
    | { type: 'relationships' } // what must be learned before each task and KSA
    // Which of them entering students already have. `partly` is still trained, and `note` asks for the split.
    | { type: 'prerequisites'; question: string; yes: string; partly: string; no: string; note: string; labels: LineLabels }
  )

/** What the finished page shows, top to bottom. */
/** The words above and below the line in the hierarchy, and the tag on an item that is partly below it. */
export type LineLabels = { above: string; below: string; partly: string }

export type DocPart =
  | { type: 'heading'; text: string }
  | { type: 'field'; kind: Kind; field: string; label: string }
  | { type: 'fields'; section: string } // every field of one of this step's form sections
  | { type: 'outline'; ksas: boolean }
  | { type: 'hierarchy'; line?: LineLabels } // the drawing, with or without the prerequisite line

export type StepDef = {
  id: string
  title: string
  summary: string
  sections: Section[]
  document: { title: string; parts: DocPart[] }
}

export type Pack = { id: string; title: string; steps: StepDef[] }

/** The one way the app reads hints, so another source of hints could be added here later. */
export function hintsFor(def: { hints?: Hint[] }): Hint[] {
  return def.hints ?? []
}

/** What a form field shows, which for a carried one is written elsewhere. */
export function valueOf(p: Project, kind: Kind, field: FieldDef): string {
  const [from, id] = field.type === 'carried' ? [field.from.kind, field.from.field] : [kind, field.id]
  return single(p, from)?.values[id] ?? ''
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
  }
}
