// How far along each section is, worked out from what is written. Only "looked at" is stored, because
// many lines and boxes need nothing added and would otherwise never count as done.
import { acts, factorGaps, goalLines, isListed, sentenceGaps } from './analysis'
import { enteringOf, members } from './hierarchy'
import { childrenOf, ksas, ksasFor, NEEDS_FIRST, outline, setValue, single, type Item, type Project } from './model'
import { gapsIn, targets } from './objectives'
import type { Section } from './pack'
import { asked, isAnswered, ownKsas, sheetGaps, sheetTargets, undecidedKsas } from './worksheets'

export type Count = { done: number; total: number }
/** The sections gone through one entry at a time. */
export type WalkType = 'ksas' | 'relationships' | 'prerequisites'

const looked = (type: WalkType) => `looked:${type}`

/** "Partly" leaves open which part, until the note says. */
export const lacksNote = (item: Item) => enteringOf(item) === 'partly' && !item.values.enteringNote?.trim()

export function isDone(p: Project, type: WalkType, item: Item): boolean {
  if (type === 'prerequisites') return enteringOf(item) !== undefined && !lacksNote(item)
  const answered = type === 'ksas' ? ksasFor(p, item.id).length > 0 : item.links.some((l) => l.field === NEEDS_FIRST)
  return answered || item.values[looked(type)] !== undefined
}

/** Notes that someone has moved on from an entry. A decision is only done once it is made. */
export function markLooked(p: Project, type: WalkType, item: Item): Project {
  return type === 'prerequisites' || isDone(p, type, item) ? p : setValue(p, item.id, looked(type), 'yes')
}

/** Null when nothing in the section can be counted. A list that is still empty counts as one thing to do. */
export function progressOf(p: Project, section: Section): Count | null {
  const count = <T>(all: T[], done: (one: T) => unknown): Count => ({ done: all.filter(done).length, total: all.length || 1 })
  switch (section.type) {
    case 'form': {
      const values = single(p, section.kind)?.values ?? {}
      return count(asked(section.fields, values).filter((f) => f.type !== 'carried' && f.type !== 'note'), (f) => isAnswered(f, values[f.id]))
    }
    case 'outline':
      return count(outline(p), (l) => l.item.values.text?.trim())
    case 'ksas':
      return count(outline(p), (l) => isDone(p, section.type, l.item))
    case 'relationships':
    case 'prerequisites':
      return count(members(p), (i) => isDone(p, section.type, i))
    case 'objectives': {
      // Nothing left to train is done, but nothing in the outline yet is not.
      const nothing = !(section.of === 'task' ? childrenOf(p) : ksas(p)).length
      const all = targets(p, section.of)
      return { done: all.filter((t) => !gapsIn(p, section, t).length).length, total: nothing ? 1 : all.length }
    }
    case 'worksheet': {
      const all = sheetTargets(p, section)
      return { done: all.filter((t) => !sheetGaps(p, section, t).length).length, total: all.length + (section.kind === 'practice' && section.of === 'ksa' ? undecidedKsas(p).length : 0) || unstarted(p, section.of) }
    }
    case 'ksaOutlines': {
      const all = ownKsas(p)
      return { done: all.filter((k) => isOutlined(p, k)).length, total: all.length + undecidedKsas(p).length || unstarted(p, 'ksa') }
    }
    case 'hps': {
      const { values } = single(p, 'analysis')!
      return count(section.factors, (f) => !factorGaps(section, f, values).length)
    }
    case 'goalList':
      return count(goalLines(p), (l) => isListed(p, l))
    case 'sentences':
      return count(acts(p), (l) => !sentenceGaps(section, l.item).length)
    case 'ksaList':
      return null
  }
}

/** With nothing to work from yet, there is still one thing to do. A KSA counts until it is said where it is trained, because it may need work here. */
const unstarted = (p: Project, of: 'task' | 'ksa') => ((of === 'task' ? childrenOf(p) : ksas(p)).length ? 0 : 1)

/** Whether a KSA has a task analysis of its own, with no blank line in it. */
export function isOutlined(p: Project, ksa: Item): boolean {
  const lines = outline(p, ksa.id)
  return lines.length > 0 && lines.every((l) => l.item.values.text?.trim())
}

export const isComplete = (c: Count) => c.done === c.total
