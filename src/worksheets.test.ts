import { describe as group, expect, it } from 'vitest'
import { members } from './hierarchy'
import { mergeKsa } from './Ksas'
import {
  addItem, childrenOf, ENTERING, find, link, markReviewed, moveItem, newItem, OUTLINED, outline, parseProject, removeItem, reviews, setValue, sheetOf, TAUGHT,
  trainingOf, VARYING, WRITTEN_FROM, type Project,
} from './model'
import { objectiveOf, setTraining, writeObjective } from './objectives'
import { packFor } from './packs'
import { isComplete, progressOf } from './progress'
import { sampleProject } from './sample'
import { asked, isAnswered, listOf, ownKsas, rowsOf, sayList, sheetGaps, sheetTargets, sheetValues, startOf, straySheets, trainIn, undecidedKsas, writeSheet, type WorksheetSection } from './worksheets'

const sample = sampleProject('sample')
const sections = packFor('sample').steps.flatMap((s) => s.sections)
const section = (id: string) => sections.find((s) => s.id === id) as WorksheetSection
const [unitTests, ksaTests, taskPractice, ksaPractice] = ['unitTests', 'ksaTests', 'taskPractice', 'ksaPractice'].map(section) as [WorksheetSection, WorksheetSection, WorksheetSection, WorksheetSection]
const named = (text: string) => members(sample).find((i) => i.values.text === text)!
const gather = named('Gather supplies')
const remove = named('Remove the plant')
const rot = named('signs of root rot')
const judge = named('judge resistance by feel')
/** The same project before any test or practice was written. */
const bare: Project = { ...sample, items: sample.items.filter((i) => i.kind !== 'test' && i.kind !== 'practice') }

group('the questions', () => {
  it('asks only what the answers lead to, and counts blanks on that path alone', () => {
    let p = writeSheet(bare, unitTests, gather, 'item', 'Fetch it')
    const ids = () => asked(unitTests.fields, sheetValues(p, unitTests, gather)).map((f) => f.id)
    expect(ids()).toEqual(['item', 'conditions', 'student', 'evaluates', 'addressed'])
    p = writeSheet(p, unitTests, gather, 'addressed', 'yes')
    expect(sheetGaps(p, unitTests, gather)).toEqual(['conditions', 'student', 'evaluates', 'chance'])
    p = writeSheet(writeSheet(p, unitTests, gather, 'chance', 'yes'), unitTests, gather, 'addressed', 'no')
    expect(ids()).not.toContain('chance')
    expect(sheetOf(p, 'test', gather.id)!.values.chance).toBe('yes') // still there if they change their mind
  })

  it('keeps lists as text, and takes damaged ones for empty', () => {
    expect(listOf([['', ' ']])).toBe('')
    expect(rowsOf(listOf([['Pot', 'Clay\nPlastic']]))).toEqual([['Pot', 'Clay\nPlastic']])
    for (const bad of [undefined, '', 'N/A', '[1', '{}']) expect(rowsOf(bad)).toEqual([])
    expect(sayList(listOf([['Pot', 'Clay\nPlastic'], ['', ''], ['Soil', 'Dry']]))).toBe('Pot: Clay, Plastic; Soil: Dry')
    const varying = unitTests.fields.find((f) => f.id === 'varying')!
    expect(isAnswered(varying, listOf([['Pot', '']]))).toBe(false)
    expect(isAnswered(varying, listOf([['Pot', 'Clay'], ['', '']]))).toBe(true)
  })

  it('starts each update of a practice from the last one written, and still asks for it', () => {
    const p = writeSheet(bare, taskPractice, remove, 'practice1', 'In pairs')
    const last = taskPractice.fields.find((f) => f.id === 'practice4')!
    expect(startOf(taskPractice.fields, sheetValues(p, taskPractice, remove), last)).toBe('In pairs')
    expect(sheetGaps(p, taskPractice, remove)).toContain('practice2')
  })
})

group('where a KSA is trained', () => {
  it('starts from its objective, and then its test has the last word', () => {
    expect(trainingOf(bare, judge.id)).toEqual({ how: 'within', tasks: [remove.id] })
    expect(ownKsas(bare)).toEqual([find(bare, rot.id)])
    const p = trainIn(bare, ksaTests, judge, 'own')
    expect(ownKsas(p).map((k) => k.id)).toEqual([judge.id, rot.id])
    expect(objectiveOf(p, judge.id)!.values.train).toBe('within')
    expect(sheetTargets(p, ksaPractice)).toHaveLength(2)
    expect(sheetTargets(p, ksaTests)).toHaveLength(4)
  })

  it('is open while the objective is unsure, and then nothing that rests on it is done', () => {
    const p = ['tool and supply names', 'judge resistance by feel', 'signs of root rot', 'parts of a plant'].reduce((q, k) => setTraining(q, named(k).id, 'unsure'), bare)
    expect(undecidedKsas(p)).toHaveLength(4)
    expect(sheetGaps(p, ksaTests, judge)).toContain('train')
    expect(isComplete(progressOf(p, ksaPractice)!)).toBe(false)
    expect(isComplete(progressOf(p, sections.find((s) => s.type === 'ksaOutlines')!)!)).toBe(false)
  })
})

group('what an earlier change flags', () => {
  const about = (p: Project, field: string) => reviews(p).filter((r) => r.link.field === field)

  it('flags the test and practice of an objective that reads differently', () => {
    expect(reviews(sample)).toEqual([])
    const p = writeObjective(sample, remove.id, 'text', 'Take it out')
    expect(about(p, WRITTEN_FROM).map((r) => r.item.kind)).toEqual(['test', 'practice'])
    expect(reviews(about(p, WRITTEN_FROM).reduce(markReviewed, p))).toEqual([])
  })

  it('waits for the objective before linking to it', () => {
    const blank = writeObjective(bare, remove.id, 'text', '')
    let p = writeSheet(blank, unitTests, remove, 'item', 'Take it out')
    p = writeObjective(p, remove.id, 'text', 'Take the plant out')
    expect(reviews(p)).toEqual([])
    p = writeSheet(p, unitTests, remove, 'item', 'Take the plant out')
    expect(about(writeObjective(p, remove.id, 'text', 'Lift it'), WRITTEN_FROM)).toHaveLength(1)
  })

  it('flags a practice when the conditions in its test change, or a KSA joins or leaves the task', () => {
    const more = writeSheet(sample, unitTests, remove, 'varying', listOf([['Pot', 'Clay']]))
    expect(about(more, VARYING).map((r) => r.now)).toEqual([listOf([['Pot', 'Clay']])])
    expect(about(writeSheet(sample, unitTests, remove, 'addressed', 'yes'), VARYING)[0]!.now).toBe('')

    const joined = trainIn(sample, ksaTests, rot, 'within', [remove.id])
    expect(about(joined, TAUGHT).map((r) => [r.was, r.now])).toEqual([['', 'K: Know signs of root rot']])
    const settled = about(joined, TAUGHT).reduce(markReviewed, joined)
    expect(about(settled, TAUGHT)).toEqual([])
    const left = trainIn(settled, ksaTests, rot, 'own')
    expect(about(left, TAUGHT).map((r) => r.now)).toEqual([null])
    expect(about(about(left, TAUGHT).reduce(markReviewed, left), TAUGHT)).toEqual([])
  })

  it('keeps what was written for a removed task until someone removes it, and says it once', () => {
    const p = removeItem(sample, remove.id)
    expect(straySheets(p, unitTests)).toHaveLength(1)
    expect(reviews(p).filter((r) => r.item.kind === 'test' && r.item.values.of === 'task')).toHaveLength(1)
  })

  it('hides what was written for a prerequisite', () => {
    const known = setValue(sample, rot.id, ENTERING, 'yes')
    expect(sheetTargets(known, ksaTests).map((k) => k.id)).not.toContain(rot.id)
    expect(reviews(setValue(known, rot.id, 'text', 'rot')).filter((r) => ['test', 'practice'].includes(r.item.kind) || r.link.field === OUTLINED)).toEqual([])
  })
})

group('a task analysis for one KSA', () => {
  it('is an outline of its own, whose lines never become tasks', () => {
    const lines = outline(sample, rot.id)
    expect(lines.map((l) => l.path)).toEqual(['1', '2', '3', '3.a', '3.b', '4'])
    expect(moveItem(sample, lines[0]!.item.id, 'out')).toBe(sample)
    const out = moveItem(sample, lines[3]!.item.id, 'out')
    expect(childrenOf(out, rot.id)).toHaveLength(5)
    expect(childrenOf(out)).toHaveLength(5)
    expect(parseProject(JSON.stringify(sample))).toEqual(sample)
  })

  it('is flagged when the KSA reads differently, and only while it is trained on its own', () => {
    const p = setValue(sample, rot.id, 'text', 'signs of root rot and dry roots')
    expect(reviews(p).filter((r) => r.link.field === OUTLINED)).toHaveLength(1)
    expect(reviews(trainIn(p, ksaTests, rot, 'within', [remove.id])).filter((r) => r.link.field === OUTLINED)).toEqual([])
  })

  it('moves with its KSA when two are merged, and one test is kept', () => {
    const twin = newItem('ksa', { type: 'K', text: 'rot signs' })
    const step = newItem('step', { text: 'Look' }, twin.id)
    let p = addItem(addItem(sample, twin), step)
    p = writeSheet(link(p, twin.id, OUTLINED, twin.id), ksaTests, twin, 'item', 'Point')
    const merged = mergeKsa(p, rot.id, twin.id)
    expect(childrenOf(merged, rot.id)).toHaveLength(5)
    expect(() => parseProject(JSON.stringify(merged))).not.toThrow()
    expect(sheetOf(merged, 'test', rot.id)!.values.item).toBe('Point to the rotten roots.')
    expect(straySheets(merged, ksaTests)).toHaveLength(1)
  })
})
