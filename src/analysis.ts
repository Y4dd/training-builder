// The performance analysis and the goal analysis: the questions about each factor, and the performances a goal comes down to.
import { CAUSE, factorCounts, HPS, link, outline, SENTENCE, setValue, single, type Item, type OutlineLine, type Project } from './model'
import type { Factor, FieldDef, HpsDef, Section } from './pack'
import { asked, isAnswered } from './worksheets'

export type SentenceSection = Extract<Section, { type: 'sentences' }>
/** The answers of the discrepancy that causes and solutions rest on. */
const DISCREPANCY = ['should', 'instead']

const causeOf = (factor: Factor) => `cause:${factor.id}`
const solutionOf = (factor: Factor) => `solution:${factor.id}`

export const factorName = (factor: Factor) => `${factor.id}. ${factor.title}`

/** A factor's questions, and once one is answered “no”, its cause and solution. */
export function factorFields(def: HpsDef, factor: Factor, values: Item['values']): FieldDef[] {
  const options = [{ id: 'yes', label: def.yes }, { id: 'no', label: def.no }]
  const questions = factor.questions.map((label, n): FieldDef => ({ id: `${HPS}:${factor.id}:${n + 1}`, label, type: 'choice', options }))
  if (!questions.some((q) => values[q.id] === 'no')) return questions
  return [...questions, { id: causeOf(factor), label: def.cause, type: 'longtext' }, { id: solutionOf(factor), label: def.solution, type: 'longtext' }]
}

export const factorGaps = (def: HpsDef, factor: Factor, values: Item['values']) =>
  factorFields(def, factor, values).filter((f) => !isAnswered(f, values[f.id])).map((f) => f.id)

/** What is written about a factor besides the answers, which is what a changed discrepancy puts in doubt. */
export const hasCause = (def: HpsDef, factor: Factor, values: Item['values']) =>
  factorFields(def, factor, values).some((f) => f.type === 'longtext' && values[f.id]?.trim())

export function writeFactor(p: Project, field: FieldDef, value: string): Project {
  const analysis = single(p, 'analysis')!
  const next = setValue(p, analysis.id, field.id, value)
  if (field.type !== 'longtext') return next
  return DISCREPANCY.reduce((q, part) => (analysis.values[part]?.trim() ? link(q, analysis.id, CAUSE, analysis.id, part) : q), next)
}

export const sayNoes = (def: HpsDef, n: number) => (n ? `${n} answered “${def.no}”` : 'No problem')

/** `factorCounts` in words. */
export function sayFactors(def: HpsDef, counts: string): string {
  if (counts === '0') return `No question is answered “${def.no}”.`
  return counts.split(', ').flatMap((one) => {
    const [id, n] = one.split(' ')
    const factor = def.factors.find((f) => f.id === id)
    return factor ? [`${factorName(factor)}: ${sayNoes(def, Number(n))}`] : []
  }).join('; ')
}

export const noesIn = (factor: Factor, analysis: Item) =>
  Number(factorCounts(analysis).split(', ').find((one) => one.startsWith(`${factor.id} `))?.split(' ')[1] ?? 0)

/** The goal's lines in reading order. */
export const goalLines = (p: Project): OutlineLine[] => outline(p, single(p, 'goal')!.id)

/** A line is done when it says something, and a vague one when something is listed under it too. */
export const isListed = (p: Project, { item }: OutlineLine) =>
  Boolean(item.values.text?.trim()) && (item.kind !== 'fuzzy' || p.items.some((i) => i.parent === item.id))

/** The lines someone could see a person do. Vague ones are there only for what is under them. */
export const acts = (p: Project) => goalLines(p).filter((l) => l.item.kind === 'act')

export const sentenceGaps = (section: SentenceSection, act: Item) =>
  asked(section.fields, act.values).filter((f) => !isAnswered(f, act.values[f.id])).map((f) => f.id)

export function writeAct(p: Project, act: Item, field: string, value: string): Project {
  const next = setValue(p, act.id, field, value)
  return field === SENTENCE && act.values.text?.trim() ? link(next, act.id, SENTENCE, act.id) : next
}
