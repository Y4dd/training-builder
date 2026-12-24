import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { acts, writeAct, writeFactor } from './analysis'
import { App } from './App'
import { addItem, blankProject, childrenOf, moveItem, newItem, outline, parseProject, reviews, setKind, setValue, single, type Project } from './model'
import { needed, settles } from './pack'
import { packFor } from './packs'
import { progressOf } from './progress'
import { sampleProject } from './sample'
import { blanksIn, StepDocument } from './StepDocument'
import { KEY, save } from './storage'

const steps = packFor('sample').steps
const step = (id: string) => steps.find((s) => s.id === id)!
const sample = sampleProject('sample')
const set = (p: Project, kind: 'analysis' | 'goal', field: string, value: string) => setValue(p, single(p, kind)!.id, field, value)
const saved = () => parseProject(localStorage.getItem(KEY)!)
const main = () => within(screen.getByRole('main'))
const open = (hash: string, project: Project) => {
  save(project)
  location.hash = hash
  return render(<App />)
}

beforeEach(() => {
  localStorage.clear()
  location.hash = ''
  window.scrollTo = vi.fn() as never
  Element.prototype.scrollIntoView = vi.fn()
})

it('has nothing blank or to review in the sample', () => {
  expect(reviews(sample)).toEqual([])
  for (const id of ['performance-analysis', 'goal-analysis']) expect(blanksIn(sample, step(id))).toEqual([])
})

it('opens a project saved before these steps existed', () => {
  const old = blankProject('sample')
  const { items } = parseProject(JSON.stringify({ ...old, items: old.items.filter((i) => i.kind !== 'analysis' && i.kind !== 'goal') }))
  expect(items.map((i) => i.kind)).toEqual(expect.arrayContaining(['analysis', 'goal']))
})

it('keeps the performances of a goal out of the training’s outline', () => {
  const goal = single(sample, 'goal')!
  const texts = outline(sample).map((l) => l.item.values.text)
  expect(acts(sample).length).toBe(3)
  for (const { item } of acts(sample)) expect(texts).not.toContain(item.values.text)
  const first = childrenOf(sample, goal.id)[0]!
  expect(moveItem(sample, first.id, 'out')).toBe(sample)
})

it('flags the causes, the conclusion and the goal when what they rest on changes, and changes none of them', () => {
  const changed = set(sample, 'analysis', 'should', 'Members enjoy their houseplants.')
  expect(reviews(changed).map((r) => r.link.field).sort()).toEqual(['cause', 'expected'])
  expect(single(changed, 'analysis')!.values['cause:E']).toBe(single(sample, 'analysis')!.values['cause:E'])

  const other = writeFactor(sample, { id: 'hps:E:1', label: '', type: 'choice', options: [] }, 'yes')
  expect(reviews(other).map((r) => [r.link.field, r.was, r.now])).toEqual([['hps', 'D 1, E 1', 'D 1']])

  const list = set(sample, 'goal', 'text', 'Members like their plants.')
  expect(reviews(list).map((r) => r.link.field)).toEqual(['listed'])
})

it('flags a sentence when its performance is reworded, and not while it is too vague', () => {
  const { item } = acts(sample)[0]!
  const changed = setValue(sample, item.id, 'text', 'Repots it')
  expect(reviews(changed).map((r) => r.link.field)).toEqual(['sentence'])
  expect(reviews(setKind(changed, item.id, 'fuzzy'))).toEqual([])
  const fresh = addItem(sample, newItem('act', {}, single(sample, 'goal')!.id))
  expect(reviews(writeAct(fresh, fresh.items.at(-1)!, 'sentence', 'Early'))).toEqual([]) // nothing to go stale yet
})

it('leaves out what is not needed, and brings its answers back', () => {
  const none = set(sample, 'goal', 'fuzzies', 'no')
  const left = needed(none, step('goal-analysis'))
  expect(left.sections.map((s) => s.id)).toEqual(['goal'])
  expect(blanksIn(set(none, 'goal', 'text', ''), left)).toEqual([])
  const changed = set(none, 'goal', 'text', 'Something else')
  expect(reviews(changed).filter((r) => left.sections.some((s) => settles(s, r)))).toEqual([])
  expect(needed(set(none, 'goal', 'fuzzies', 'yes'), step('goal-analysis')).sections).toHaveLength(3)
  expect(needed(set(sample, 'analysis', 'doing', 'yes'), step('performance-analysis')).sections.map((s) => s.id)).toEqual(['discrepancy'])
})

it('counts a factor once its questions are answered, and one with a “no” once it has a cause and a solution', () => {
  const section = step('performance-analysis').sections.find((s) => s.type === 'hps')!
  expect(progressOf(sample, section)).toEqual({ done: 6, total: 6 })
  expect(progressOf(set(sample, 'analysis', 'solution:E', ' '), section)).toEqual({ done: 5, total: 6 })
  expect(progressOf(set(sample, 'analysis', 'hps:F:1', ''), section)).toEqual({ done: 5, total: 6 })
})

it('asks for a cause only after a “no”, and says on the diagram what each factor comes to', async () => {
  const user = userEvent.setup()
  open('#/performance-analysis/factors', blankProject('sample'))
  expect(main().getByRole('heading', { name: 'A. Expectations' })).toBeTruthy()
  expect(main().queryByLabelText('Why this is a problem')).toBeNull()
  const [first] = main().getAllByRole('radio', { name: 'No' })
  await user.click(first!)
  await user.type(main().getByLabelText('Why this is a problem'), 'Nobody wrote it down')
  expect(single(saved(), 'analysis')!.values['cause:A']).toBe('Nobody wrote it down')

  await user.click(main().getByRole('button', { name: /^F\. Fit/ }))
  await user.click(main().getByRole('radio', { name: 'Yes' }))
  expect(main().getByRole('button', { name: /^F\. Fit/ }).textContent).toContain('No problem')
})

it('moves between the factors the way they are drawn, not by their letters', async () => {
  const user = userEvent.setup()
  // jsdom lays nothing out, so this gives each box its place: B A C above F E D.
  const places = ['input', 'output', 'consequences', 'capacity', 'skill', 'feedback']
  const spy = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const n = places.indexOf(this.closest('li')?.dataset.spot ?? '')
    return new DOMRect((n % 3) * 200, Math.floor(n / 3) * 300, 150, 90)
  })
  open('#/performance-analysis/factors', sample)
  main().getByRole('button', { name: /^A\./ }).focus()
  for (const [key, letter] of [['Right', 'C'], ['Right', 'C'], ['Down', 'D'], ['Left', 'E'], ['Left', 'F'], ['Up', 'B']]) {
    await user.keyboard(`{Arrow${key}}`)
    expect(document.activeElement!.textContent).toMatch(new RegExp(`^${letter}\\.`))
  }
  spy.mockRestore()
})

it('shows one notice for a changed discrepancy at each cause, and settles them together', async () => {
  const user = userEvent.setup()
  open('#/performance-analysis/factors', set(sample, 'analysis', 'instead', 'They water it too much.'))
  expect(main().getByRole('heading', { name: 'D. Comments' })).toBeTruthy()
  expect(main().getAllByText('needs review')).toHaveLength(2)
  await user.click(main().getByRole('button', { name: /still right/i }))
  expect(reviews(saved())).toEqual([])
})

it('ends the step where an answer ends it, and goes on to the next one', async () => {
  const user = userEvent.setup()
  open('#/goal-analysis/goal', blankProject('sample'))
  expect(main().getByRole('link', { name: /^Next: What it looks like/ })).toBeTruthy()
  await user.click(main().getByRole('radio', { name: 'No' }))
  expect(main().getByText('You can skip this step.')).toBeTruthy()
  expect(main().getByRole('link', { name: /^Next:/ }).textContent).toBe('Next: Performance, trigger and end')
  expect(within(screen.getByRole('navigation', { name: 'Steps' })).queryByRole('link', { name: /What it looks like/ })).toBeNull()
})

it('lists performances, and breaks down the vague ones', async () => {
  const user = userEvent.setup()
  open('#/goal-analysis/performances', set(blankProject('sample'), 'goal', 'text', 'Happy members'))
  await user.click(main().getByRole('button', { name: 'Add an action' }))
  await user.keyboard('Is friendly')
  expect(outline(saved())).toEqual([])
  await user.selectOptions(main().getByRole('combobox', { name: 'Type of line 1' }), 'Vague')
  await user.click(main().getByRole('button', { name: 'Add an action to 1' }))
  await user.keyboard('Says hello')
  expect(acts(saved()).map((l) => [l.path, l.item.values.text])).toEqual([['1.a', 'Says hello']])
  expect(single(saved(), 'goal')!.links.map((l) => l.seen)).toEqual(['Happy members'])
})

it('shows both analyses as pages', () => {
  const props = { project: sample, onEdit: vi.fn(), onReview: vi.fn() }
  const { container, unmount } = render(<StepDocument {...props} step={step('performance-analysis')} />)
  expect(screen.getByText('Training can help here.')).toBeTruthy()
  expect(container.querySelectorAll('.hps button')).toHaveLength(0)
  expect(screen.getByText('Teach them to repot a houseplant.')).toBeTruthy()
  expect(container.querySelector('[data-field="problem"] dd')!.textContent).toBe('No, they don’t know how')
  unmount()
  render(<StepDocument {...props} step={step('goal-analysis')} />)
  expect(screen.getByText('Takes good care of the soil').textContent).toBe('Vague: Takes good care of the soil')
  expect(screen.getByText('Waters when the top 2 cm of soil is dry.')).toBeTruthy()
})
