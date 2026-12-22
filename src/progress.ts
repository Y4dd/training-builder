// How far along each section is, worked out from what is written. Only "looked at" is stored, because
// many lines and boxes need nothing added and would otherwise never count as done.
import { enteringOf, members } from './hierarchy'
import { childrenOf, ksas, ksasFor, NEEDS_FIRST, outline, setValue, single, type Item, type Project } from './model'
import { gapsIn, targets } from './objectives'
import type { Section } from './pack'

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
      return count(section.fields.filter((f) => f.type !== 'carried'), (f) => values[f.id]?.trim())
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
    case 'ksaList':
      return null
  }
}

export const isComplete = (c: Count) => c.done === c.total
