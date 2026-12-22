// A pack is one course's steps, as data. Wording belongs here, never in components.
import type { Kind } from './model'

/** Guidance shown beside a field or section. `source` says where the course materials state it. */
export type Hint = { text: string; source: string }

export type FieldDef = { id: string; label: string; type: 'text' | 'longtext'; hints?: Hint[] }

type SectionBase = { id: string; title: string; intro?: string; hints?: Hint[] }
export type Section = SectionBase &
  (
    | { type: 'form'; kind: Kind; fields: FieldDef[] } // fields of the project's one item of this kind
    | { type: 'outline' } // tasks, steps and decisions
    | { type: 'ksas' } // KSAs for each outline line, one line at a time
    // Every unique KSA, with the lines that need it. `readBack` shows a skill or ability in a sentence, at {text}.
    | { type: 'ksaList'; readBack?: string }
  )

/** What the finished page shows, top to bottom. */
export type DocPart =
  | { type: 'heading'; text: string }
  | { type: 'field'; kind: Kind; field: string; label: string }
  | { type: 'outline'; ksas: boolean }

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
