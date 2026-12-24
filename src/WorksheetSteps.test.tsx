import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { App } from './App'
import { members } from './hierarchy'
import { childrenOf, parseProject, reviews, sheetOf, TAUGHT, trainingOf, WRITTEN_FROM } from './model'
import { setTraining, writeObjective } from './objectives'
import { sampleProject } from './sample'
import { KEY, save } from './storage'
import { rowsOf, trainIn, writeSheet } from './worksheets'

const sample = sampleProject('sample')
const named = (text: string) => members(sample).find((i) => i.values.text === text)!
const [remove, rot] = [named('Remove the plant'), named('signs of root rot')]
const bare = { ...sample, items: sample.items.filter((i) => i.kind !== 'test' && i.kind !== 'practice') }
const saved = () => parseProject(localStorage.getItem(KEY)!)
const main = () => within(screen.getByRole('main'))
const choose = (question: RegExp | string, answer: string) =>
  userEvent.click(within(main().getByRole('group', { name: question })).getByRole('radio', { name: answer }))

function open(project: typeof sample, hash: string) {
  save(project)
  location.hash = hash
  render(<App />)
}

beforeEach(() => {
  localStorage.clear()
  window.scrollTo = vi.fn() as never
  Element.prototype.scrollIntoView = vi.fn()
})

it('asks a follow-up only when an answer leads to it, and keeps what was written on the other path', async () => {
  open(bare, '#/tests/unitTests')
  expect(main().getByRole('heading', { level: 2 }).textContent).toBe('Gather supplies')
  expect(main().queryByText('Could someone pass by luck?')).toBeNull()
  await choose(/cover every situation/, 'Yes')
  await choose('Could someone pass by luck?', 'Yes')
  await userEvent.type(main().getByLabelText(/second test that luck/), 'Again')
  await choose(/cover every situation/, 'No')
  expect(main().queryByText('Could someone pass by luck?')).toBeNull()
  await choose(/cover every situation/, 'Yes')
  expect(main().getByLabelText(/second test that luck/)).toHaveProperty('value', 'Again')
})

it('adds, orders and removes rows with the keyboard in the right place, and takes a removal back', async () => {
  open(sample, '#/practice/taskPractice')
  await userEvent.selectOptions(main().getByLabelText('Go to practice'), 'Remove the plant')
  const list = () => main().getByRole('group', { name: /changes from one time to the next, easiest first/ })
  const first = () => within(list()).getAllByRole('textbox').filter((_, i) => i % 2 === 0).map((b) => (b as HTMLTextAreaElement).value)
  expect(first()).toEqual(['How firmly the plant sits', 'Pot', 'Size of the plant'])
  await userEvent.click(within(list()).getByRole('button', { name: 'Move 3 up' }))
  expect(first()).toEqual(['How firmly the plant sits', 'Size of the plant', 'Pot'])
  expect(document.activeElement).toBe(within(list()).getByRole('button', { name: 'Move 2 up' }))
  await userEvent.click(within(list()).getByRole('button', { name: 'Add something that changes' }))
  expect(document.activeElement).toBe(within(list()).getByRole('textbox', { name: 'What changes 4' }))
  await userEvent.keyboard('Light')
  expect(rowsOf(sheetOf(saved(), 'practice', remove.id)!.values.varying)).toHaveLength(4)
  await userEvent.click(within(list()).getByRole('button', { name: 'Remove 4' }))
  expect(document.activeElement).toBe(within(list()).getByRole('textbox', { name: 'What changes 3' }))
  await userEvent.keyboard('{Control>}z{/Control}')
  await userEvent.click(within(list()).getByRole('button', { name: 'Remove 1' }))
  expect(first()).toEqual(['Size of the plant', 'Pot', 'Light'])
  expect(screen.getByText('Removed “How firmly the plant sits”')).toBeTruthy()
  await userEvent.keyboard('{Control>}z{/Control}')
  expect(first()).toHaveLength(4)
  expect(document.activeElement).toBe(within(list()).getByRole('textbox', { name: 'What changes 1' }))
  await userEvent.click(within(list()).getByRole('button', { name: 'Remove 2' }))
  await userEvent.click(screen.getByRole('button', { name: /^Undo/ }))
  expect(document.activeElement).toBe(within(list()).getByRole('textbox', { name: 'What changes 2' }))
  // The test it started from has not changed.
  expect(rowsOf(sheetOf(saved(), 'test', remove.id)!.values.varying)).toHaveLength(3)
})

it('goes from Next to the top of the next entry, so Tab reaches its first question', async () => {
  open(sample, '#/tests/unitTests')
  await userEvent.click(main().getByRole('button', { name: 'Next test' }))
  expect(document.activeElement).toBe(main().getByRole('heading', { level: 2, name: 'Remove the plant' }))
})

it('starts each practice update as it was last written, to keep or change', async () => {
  open(writeSheet(bare, { kind: 'practice', of: 'task' }, remove, 'practice1', 'In pairs'), '#/practice/taskPractice')
  await userEvent.selectOptions(main().getByLabelText('Go to practice'), remove.id)
  const update = () => main().getAllByLabelText(/practice so far/)[0]! as HTMLTextAreaElement
  expect(update().value).toBe('In pairs')
  await userEvent.click(main().getAllByRole('button', { name: 'Keep it as it is' })[0]!)
  expect(document.activeElement).toBe(update())
  expect(sheetOf(saved(), 'practice', remove.id)!.values.practice2).toBe('In pairs')
})

it('settles in its test where a KSA is trained, and sends an open one there', async () => {
  open(setTraining(bare, rot.id, 'unsure'), '#/practice/ksaPractice')
  expect(main().getByText(/not said yet where/).textContent).toContain('signs of root rot')
  await userEvent.click(main().getByRole('link', { name: 'Go to Test for each KSA' }))
  await userEvent.selectOptions(await main().findByLabelText('Go to test'), rot.id)
  await choose('Where will you teach it?', 'Inside a task')
  await userEvent.click(main().getByRole('checkbox', { name: 'Remove the plant' }))
  expect(trainingOf(saved(), rot.id)).toEqual({ how: 'within', tasks: [remove.id] })
  await choose('Where will you teach it?', 'By itself')
  expect(main().getByText(/unit of its own/)).toBeTruthy()
  act(() => { location.hash = '#/ksa-analyses/outlines' })
  expect((await main().findByRole('heading', { level: 2 })).textContent).toContain('signs of root rot')
})

it('never calls a KSA that is not placed yet none at all', () => {
  const root = named('Check the roots')
  open(writeSheet(setTraining(bare, rot.id, 'unsure'), { kind: 'practice', of: 'task' }, root, 'practice1', 'x'), '#/practice/taskPractice')
  act(() => { fireEvent.change(main().getByLabelText('Go to practice'), { target: { value: root.id } }) })
  expect(main().getByText(/not said yet where/).textContent).toContain('signs of root rot')
  expect(main().queryByText('None')).toBeNull()
})

it('outlines a KSA with the same keys as the tasks', async () => {
  const none = { ...sample, items: sample.items.filter((i) => i.parent !== rot.id && !childrenOf(sample, rot.id).some((c) => c.id === i.parent)) }
  open(none, '#/ksa-analyses/outlines')
  await userEvent.click(main().getByRole('button', { name: 'Add a step' }))
  await userEvent.keyboard('Look{Enter}Is it brown?{Enter}If yes{Alt>}{ArrowRight}{/Alt}')
  expect(childrenOf(saved(), rot.id).map((i) => i.values.text)).toEqual(['Look', 'Is it brown?'])
  expect(childrenOf(saved())).toHaveLength(5)
  expect(main().getByText('1 of 1 outlined')).toBeTruthy()
})

it('says everything that changed for one entry in one note', async () => {
  let p = writeObjective(sample, remove.id, 'text', 'Take it out.')
  p = writeSheet(p, { kind: 'test', of: 'task' }, remove, 'addressed', 'yes')
  p = trainIn(p, { kind: 'test', of: 'ksa' }, rot, 'within', [remove.id])
  open(p, '#/practice/taskPractice')
  const notes = main().getAllByText('Needs review.')
  expect(notes).toHaveLength(1)
  const box = notes[0]!.closest('.review')!
  expect(box.textContent).toContain('It now says “Take it out.”')
  expect(box.textContent).toContain('It now has nothing.')
  expect(box.textContent).toContain('Know signs of root rot” is now one of the “KSAs you teach inside this task”.')
  await userEvent.click(within(box as HTMLElement).getByRole('button', { name: /Still right/ }))
  expect(main().queryByText('Needs review.')).toBeNull()
  const practice = sheetOf(saved(), 'practice', remove.id)!
  expect(reviews(saved()).filter((r) => r.item.id === practice.id)).toEqual([])
  expect(practice.links.find((l) => l.field === WRITTEN_FROM)!.seen).toBe('Take it out.')
  expect(practice.links.find((l) => l.field === TAUGHT && l.to === rot.id)!.seen).toContain('signs of root rot')
})

it('counts a KSA that is not placed yet as a blank, and opens the question in its test', async () => {
  open(setTraining(bare, rot.id, 'unsure'), '#/ksa-analyses')
  await userEvent.click(main().getByRole('button', { name: /1 blank/ }))
  expect((await main().findByRole('heading', { level: 2 })).textContent).toContain('signs of root rot')
  expect(within(main().getByRole('group', { name: 'Where will you teach it?' })).getAllByRole('radio')).toContain(document.activeElement)
})

it('leads the finished page with what the student gets, and opens a blank where it is answered', async () => {
  open(writeSheet(sample, { kind: 'test', of: 'task' }, remove, 'evaluates', ''), '#/tests')
  const test = main().getByText('Test 2').closest('section')!
  expect(within(test).getAllByText(/^(Test|Test in another situation \d)$/).map((t) => t.textContent)).toEqual(['Test', 'Test in another situation 1', 'Test in another situation 2'])
  await userEvent.click(main().getByRole('button', { name: /1 blank/ }))
  expect((await main().findByRole('heading', { level: 2 })).textContent).toBe('Remove the plant')
  expect(document.activeElement?.getAttribute('type')).toBe('radio')
})

it('opens the objective of the same task from its test', async () => {
  open(sample, '#/tests/unitTests')
  await userEvent.selectOptions(main().getByLabelText('Go to test'), 'Check the roots')
  await userEvent.click(main().getByRole('link', { name: 'Change it in Each task' }))
  expect((await main().findByRole('heading', { level: 2 })).textContent).toBe('Check the roots')
  expect((document.activeElement as HTMLTextAreaElement).value).toContain('Given a plant out of its pot')
})
