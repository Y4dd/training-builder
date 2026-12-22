import { expect, it } from 'vitest'
import { layout, printPage } from './layout'
import { decide } from './hierarchy'
import { blankProject, childrenOf, find, outline, removeItem, setValue } from './model'
import { packFor } from './packs'
import { isComplete, markLooked, progressOf } from './progress'
import { sampleProject } from './sample'

const sections = packFor('sample').steps.flatMap((s) => s.sections)
const all = (p: Parameters<typeof progressOf>[0]) => sections.flatMap((s) => progressOf(p, s) ?? [])

it('shows a finished project as done and an empty one as not begun', () => {
  expect(all(sampleProject('sample')).every(isComplete)).toBe(true)
  const none = all(blankProject('sample'))
  expect(none.every((c) => c.done === 0 && c.total > 0)).toBe(true)
})

it('counts a line that needs nothing once someone has moved on from it', () => {
  const ksas = sections.find((s) => s.type === 'ksas')!
  const sample = sampleProject('sample')
  const [line] = childrenOf(sample, childrenOf(sample)[4]!.id)
  const { ['looked:ksas']: _, ...values } = line!.values
  const p = { ...sample, items: sample.items.map((i) => (i.id === line!.id ? { ...i, values } : i)) }
  const total = outline(p).length
  expect(progressOf(p, ksas)).toEqual({ done: total - 1, total })
  expect(progressOf(markLooked(p, 'ksas', find(p, line!.id)!), ksas)).toEqual({ done: total, total })
  expect(markLooked(sample, 'ksas', line!)).toBe(sample) // nothing to save again
})

it('notices a blank line and a removed one', () => {
  const section = sections.find((s) => s.type === 'outline')!
  const sample = sampleProject('sample')
  const [task] = childrenOf(sample)
  expect(isComplete(progressOf(setValue(sample, task!.id, 'text', ' '), section)!)).toBe(false)
  expect(isComplete(progressOf(removeItem(sample, task!.id), section)!)).toBe(true)
})

it('prints a drawing on the smallest page that keeps its labels at 8 points', () => {
  const { width, height } = layout(sampleProject('sample'))
  expect(printPage(width, height).page).toEqual([11, 8.5])
  for (const [w, h] of [[1300, 400], [700, 1200], [1800, 900], [4000, 3000]] as const) {
    const sheet = printPage(w, h)
    expect((sheet.width / (w / 96)) * 10.5).toBeGreaterThanOrEqual(7.99)
    expect(sheet.width).toBeLessThanOrEqual(sheet.page[0] - 1.19)
    expect((sheet.width * h) / w).toBeLessThanOrEqual(sheet.page[1] - 2.19)
  }
})

it('leaves "partly" open until its note says which part', () => {
  const section = sections.find((s) => s.type === 'prerequisites')!
  const sample = sampleProject('sample')
  const id = childrenOf(sample)[0]!.id
  const p = setValue(decide(sample, id, 'partly', []), id, 'enteringNote', ' ')
  expect(isComplete(progressOf(p, section)!)).toBe(false)
  expect(isComplete(progressOf(setValue(p, id, 'enteringNote', 'The names'), section)!)).toBe(true)
})
