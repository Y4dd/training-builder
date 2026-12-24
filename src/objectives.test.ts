import { describe as group, expect, it } from 'vitest'
import { exportFile } from './storage'
import { mergeKsa } from './Ksas'
import { ENTERING, find, ksas, markReviewed, moveItem, parseProject, removeItem, reviews, setValue, single, type Project } from './model'
import { members } from './hierarchy'
import {
  gapsIn, objectiveOf, objectiveValues, setTraining, setWithin, strays, targets, tasksNeeding, tasksWithin, writeObjective, type ObjectiveSection,
} from './objectives'
import { problemWith } from './pack'
import { packFor } from './packs'
import { isComplete, progressOf } from './progress'
import { sampleProject } from './sample'

const sample = sampleProject('sample')
const step = packFor('sample').steps.find((s) => s.id === 'objectives')!
const [tasks, ksaSection] = step.sections.filter((s): s is ObjectiveSection => s.type === 'objectives') as [ObjectiveSection, ObjectiveSection]
const named = (p: Project, text: string) => members(p).find((i) => i.values.text === text)!
const rot = named(sample, 'signs of root rot')
const names = named(sample, 'tool and supply names')
const gather = named(sample, 'Gather supplies')

/** The same project before any objective was written. */
const bare: Project = { ...sample, items: sample.items.filter((i) => i.kind !== 'objective') }

group('which tasks and KSAs need an objective', () => {
  it('is everything above the line, partly known and undecided ones too', () => {
    expect(targets(sample, 'task')).toHaveLength(5)
    expect(targets(sample, 'ksa').map((k) => k.values.text)).toEqual(['tool and supply names', 'judge resistance by feel', 'signs of root rot', 'parts of a plant'])
    const tape = named(sample, 'read a tape measure').id
    expect(targets(setValue(sample, tape, ENTERING, ''), 'ksa').map((k) => k.id)).toContain(tape)
  })

  it('counts a section with nothing left to train as done, but not an empty outline', () => {
    const allKnown = targets(sample, 'ksa').reduce((p, k) => setValue(p, k.id, ENTERING, 'yes'), sample)
    expect(isComplete(progressOf(allKnown, ksaSection)!)).toBe(true)
    const empty = { ...sample, items: sample.items.filter((i) => i.kind === 'performance') }
    expect(isComplete(progressOf(empty, tasks)!)).toBe(false)
  })
})

group('writing one', () => {
  it('starts from the KSA without "know", and stores nothing until something is written', () => {
    expect(objectiveValues(bare, rot)).toEqual({ performance: 'Signs of root rot' })
    expect(objectiveOf(bare, rot.id)).toBeUndefined()
    const p = writeObjective(bare, rot.id, 'speed', 'N/A')
    expect(objectiveOf(p, rot.id)!.values).toEqual({ of: 'ksa', performance: 'Signs of root rot', speed: 'N/A' })
    expect(writeObjective(p, rot.id, 'quality', 'N/A').items).toHaveLength(p.items.length)
  })

  it('knows what is blank, and takes N/A for an answer', () => {
    expect(gapsIn(sample, ksaSection, rot)).toEqual([])
    expect(gapsIn(bare, ksaSection, rot)).toEqual(['environment', 'materials', 'speed', 'accuracy', 'quality', 'text', 'train'])
    expect(gapsIn(setTraining(sample, rot.id, 'within'), ksaSection, rot)).toEqual(['within'])
  })

  it('keeps tasks only while the KSA is trained within them, and names the others that need it', () => {
    expect(tasksWithin(sample, names.id)).toEqual([gather.id])
    expect(tasksWithin(setTraining(sample, names.id, 'own'), names.id)).toEqual([])
    const both = named(sample, 'judge resistance by feel').id
    expect(tasksNeeding(sample, both).map((t) => t.values.text)).toEqual(['Remove the plant', 'Repot the plant'])
  })

  it('checks how an answer starts only as the pack says', () => {
    const field = { id: 'performance', label: '', type: 'text' as const, checks: [{ starts: ['know how to', 'know'], say: 'No.' }, { starts: ['understand'], unless: '(', say: 'Show it.' }] }
    expect(problemWith(field, ' Know how to prune')).toBe('No.')
    expect(problemWith(field, 'To understand roots')).toBe('Show it.')
    expect(problemWith(field, 'Understand (point to) roots')).toBeUndefined()
    expect(problemWith(field, 'Knowingly prune')).toBeUndefined()
  })
})

group('when what it rests on changes', () => {
  it('flags the objective when the part that still needs training changes, and only then', () => {
    const mine = (p: Project) => reviews(p).filter((r) => r.item.id === objectiveOf(sample, names.id)!.id)
    expect(mine(sample)).toEqual([])
    const p = setValue(sample, names.id, 'enteringNote', 'Teach drainage only.')
    expect(mine(p).map((r) => r.now)).toEqual(['Teach drainage only.'])
    expect(mine(markReviewed(p, mine(p)[0]!))).toEqual([])
    expect(mine(setValue(sample, names.id, ENTERING, 'no')).map((r) => r.now)).toEqual([''])
    expect(mine(setValue(p, names.id, ENTERING, 'yes'))).toEqual([])
    expect(mine(removeItem(sample, names.id))).toHaveLength(1)
  })

  it('flags the objective of a reworded task without rewriting it, and what is trained within it', () => {
    const p = setValue(sample, gather.id, 'text', 'Collect supplies')
    const flagged = reviews(p).filter((r) => r.item.kind === 'objective')
    expect(flagged.map((r) => r.item.id).sort()).toEqual([objectiveOf(p, gather.id)!.id, objectiveOf(p, names.id)!.id].sort())
    expect(objectiveOf(p, gather.id)!.values.performance).toBe('Gather supplies')
    expect(reviews(flagged.reduce(markReviewed, p)).filter((r) => r.item.kind === 'objective')).toEqual([])
  })

  it('flags the overall objective when the performance changes', () => {
    const p = setValue(sample, single(sample, 'performance')!.id, 'text', 'Repot a fern')
    expect(reviews(p).map((r) => r.item.kind)).toContain('overall')
  })

  it('keeps an objective out of sight while its item is not trained, and brings it back', () => {
    const known = setValue(setValue(sample, rot.id, ENTERING, 'yes'), rot.id, 'text', 'rot')
    expect(reviews(known).filter((r) => r.item.kind === 'objective')).toEqual([])
    const again = setValue(known, rot.id, ENTERING, 'no')
    expect(reviews(again).filter((r) => r.item.kind === 'objective')).toHaveLength(1)
    expect(objectiveValues(again, rot).text).toBe(objectiveValues(sample, rot).text)
  })

  it('keeps the objective of a removed task to be looked at, and flags KSAs trained within it', () => {
    const p = removeItem(sample, gather.id)
    expect(strays(p, 'task').map((o) => o.values.performance)).toEqual(['Gather supplies'])
    const mine = reviews(p).filter((r) => r.item.kind === 'objective')
    expect(mine.map((r) => [r.item.values.of, r.now])).toEqual([['task', null], ['ksa', null]])
    // Nesting a task makes it a step, which is no longer trained as a task.
    const nested = moveItem(sample, named(sample, 'Remove the plant').id, 'in')
    expect(reviews(nested).filter((r) => r.item.kind === 'objective' && r.now === null)).toHaveLength(1)
  })

  it('moves with a merged KSA, and never leaves one KSA with two', () => {
    const parts = named(sample, 'parts of a plant')
    const both = mergeKsa(sample, rot.id, parts.id)
    expect(objectiveOf(both, rot.id)!.id).toBe(objectiveOf(sample, rot.id)!.id)
    expect(strays(both, 'ksa')).toHaveLength(1)
    const only = mergeKsa(removeItem(sample, objectiveOf(sample, rot.id)!.id), rot.id, parts.id)
    expect(objectiveOf(only, rot.id)!.id).toBe(objectiveOf(sample, parts.id)!.id)
    expect(strays(only, 'ksa')).toEqual([])
  })
})

it('comes back from a file as it was, and gives an older project its overall objective', () => {
  const p = setWithin(sample, names.id, named(sample, 'Repot the plant').id, true)
  expect(parseProject(exportFile(p).text)).toEqual(p)
  const old = { ...sample, items: sample.items.filter((i) => i.kind !== 'overall' && i.kind !== 'objective') }
  expect(single(parseProject(JSON.stringify(old)), 'overall')).toBeTruthy()
  expect(ksas(old).every((k) => find(sample, k.id) === k)).toBe(true)
})
