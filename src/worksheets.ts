// The test and the practice for each task and KSA: which are needed, what they start from, and what is blank in one.
import { targets, tasksNeeding } from './objectives'
import {
  ABOUT, addItem, find, link, newItem, objectiveOf, setValue, sheetOf, TAUGHT, taughtIn, trainingOf, unlink, VARYING, WITHIN, WRITTEN_FROM,
  type Item, type Project,
} from './model'
import type { FieldDef, Section } from './pack'

export type WorksheetSection = Extract<Section, { type: 'worksheet' }>
type Which = Pick<WorksheetSection, 'kind' | 'of'>
export type Values = Record<string, string | undefined>

// A list is kept as one value, so it is saved, exported and compared like any other answer.

export function rowsOf(value: string | undefined): string[][] {
  if (!value?.startsWith('[')) return []
  try {
    const rows: unknown = JSON.parse(value)
    return Array.isArray(rows) ? rows.map((r: unknown) => (Array.isArray(r) ? r.map(String) : [String(r)])) : []
  } catch {
    return []
  }
}

/** Rows with nothing in them are only there to be typed in, so a list of those is no answer. */
export function listOf(rows: string[][]): string {
  return rows.some((r) => r.some((c) => c.trim())) ? JSON.stringify(rows) : ''
}

export const writtenRows = (value: string | undefined) => rowsOf(value).filter((r) => r.some((c) => c.trim()))
export const linesIn = (text: string | undefined) => (text ?? '').split('\n').map((l) => l.trim()).filter(Boolean)

/** A list in one sentence, for a review note. */
export const sayList = (value: string) =>
  writtenRows(value).map(([first = '', ...rest]) => [first.trim(), linesIn(rest.join('\n')).join(', ')].filter(Boolean).join(': ')).join('; ')

/** The fields these answers lead to. */
export function asked(fields: FieldDef[], values: Values): FieldDef[] {
  return fields.filter((f) => Object.entries(f.when ?? {}).every(([id, answers]) => answers.includes(values[id] ?? '')))
}

export function isAnswered(field: FieldDef, value: string | undefined): boolean {
  if (field.type === 'note' || field.type === 'needed') return true
  if (field.type !== 'list' || value === field.na) return Boolean(value?.trim())
  const rows = writtenRows(value)
  return rows.length > 0 && rows.every((r) => field.columns.every((_, n) => r[n]?.trim()))
}

/** What a field shows before it is written: an earlier answer it starts from. */
export function startOf(fields: FieldDef[], values: Values, field: FieldDef): string {
  for (let f: FieldDef | undefined = field; f?.type === 'longtext' && f.keeps;) {
    const keeps: string = f.keeps
    if (values[keeps]?.trim()) return values[keeps]
    f = fields.find((x) => x.id === keeps)
  }
  return ''
}

/** What needs a test or practice. A KSA has a practice of its own only when it is trained on its own. */
export function sheetTargets(p: Project, { kind, of }: Which): Item[] {
  return kind === 'practice' && of === 'ksa' ? ownKsas(p) : targets(p, of)
}

/** KSAs that nobody has said yet where to train, so they may still need an outline and a practice. */
export const undecidedKsas = (p: Project, taskId?: string) =>
  targets(p, 'ksa').filter((k) => !trainingOf(p, k.id).how && (!taskId || tasksNeeding(p, k.id).some((t) => t.id === taskId)))

export const ownKsas = (p: Project) => targets(p, 'ksa').filter((k) => trainingOf(p, k.id).how === 'own')

export function straySheets(p: Project, { kind, of }: Which): Item[] {
  return p.items.filter((i) => i.kind === kind && i.values.of === of && i.links.some((l) => l.field === ABOUT && !find(p, l.to)))
}

/** The answers, with those that start from an earlier step until they are changed here. */
export function sheetValues(p: Project, { kind, fields }: WorksheetSection, target: Item): Values {
  const written = sheetOf(p, kind, target.id)?.values ?? {}
  if (kind === 'test') return { ...written, train: trainingOf(p, target.id).how }
  const test = sheetOf(p, 'test', target.id)?.values
  const none = fields.find((f) => f.id === VARYING)?.na
  return { [VARYING]: test?.addressed === 'yes' ? none : test?.[VARYING], ...written }
}

/** Changes a test or practice, starting it if there is none yet. It is linked to what it rests on. */
function change(p: Project, section: Which, target: Item, fn: (p: Project, id: string) => Project): Project {
  let next = p
  let sheet = sheetOf(p, section.kind, target.id)
  if (!sheet) {
    sheet = newItem(section.kind, { of: section.of })
    next = link(addItem(next, sheet), sheet.id, ABOUT, target.id)
    if (section.kind === 'practice' && section.of === 'task') {
      for (const k of taughtIn(next, target.id)) next = link(next, sheet.id, TAUGHT, k.id)
    }
  }
  const objective = objectiveOf(p, target.id)
  if (objective?.values.text?.trim()) next = link(next, sheet.id, WRITTEN_FROM, objective.id)
  const test = section.kind === 'practice' && sheetOf(p, 'test', target.id)
  if (test && test.values.addressed) next = link(next, sheet.id, VARYING, test.id, VARYING)
  return fn(next, sheet.id)
}

export function writeSheet(p: Project, section: Which, target: Item, field: string, value: string): Project {
  return change(p, section, target, (q, id) => setValue(q, id, field, value))
}

/** Decides in its test where a KSA is trained. The tasks start as the objective has them. */
export function trainIn(p: Project, section: Which, target: Item, how: 'own' | 'within', tasks = trainingOf(p, target.id).tasks): Project {
  return change(p, section, target, (q, id) => {
    let next = setValue(q, id, 'train', how)
    const kept = how === 'within' ? tasks : []
    for (const l of find(q, id)!.links) if (l.field === WITHIN && !kept.includes(l.to)) next = unlink(next, id, WITHIN, l.to)
    for (const t of kept) next = link(next, id, WITHIN, t)
    return next
  })
}

/** The fields still blank in one test or practice. */
export function sheetGaps(p: Project, section: WorksheetSection, target: Item): string[] {
  const values = sheetValues(p, section, target)
  return asked(section.fields, values)
    .filter((f) => (f.type === 'tasks' ? !trainingOf(p, target.id).tasks.length : !isAnswered(f, values[f.id])))
    .map((f) => f.id)
}
