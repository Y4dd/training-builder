import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { addItem, blankProject, childrenOf, ksas, newItem, outline, setValue, type Project } from './model'
import { writeObjective } from './objectives'
import { packFor } from './packs'
import { sampleProject } from './sample'
import { blanksIn, StepDocument } from './StepDocument'

const steps = packFor('sample').steps
const analysis = steps.find((s) => s.id === 'task-analysis')!
const derivation = steps.find((s) => s.id === 'ksas')!
const sample = sampleProject('sample')
const scrolled = vi.fn()

beforeEach(() => {
  scrolled.mockClear()
  Element.prototype.scrollIntoView = scrolled
})

function show(project: Project, step = analysis) {
  const onEdit = vi.fn()
  const onReview = vi.fn()
  const view = render(<StepDocument project={project} step={step} onEdit={onEdit} onReview={onReview} />)
  const details = (title: string) =>
    [...view.container.querySelectorAll('details')].find((d) => d.firstElementChild!.textContent === title)!
  return { ...view, onEdit, onReview, details }
}

it('shows the parts in the order the pack gives them', () => {
  const { container } = show(sample)
  expect(screen.getByRole('heading', { name: 'Task Analysis' }).nextElementSibling!.textContent).toBe(sample.name)
  const parts = [...container.querySelector('.doc-body')!.children].map((el) =>
    el.matches('ol') ? 'outline' : (el.querySelector('dt') ?? el).textContent,
  )
  expect(parts).toEqual(['Job', 'What they will learn to do', 'Outline', 'Trigger', 'outline', 'End'])
  expect(screen.getByText('Indoor gardener')).toBeTruthy()
})

it('nests every line under its parent, numbered 1, a, i, 1 by depth', () => {
  let project = sample
  let parent = outline(sample).find((l) => l.depth === 2)!.item
  for (const text of ['Fourth level', 'Fifth level']) {
    parent = newItem('step', { text }, parent.id)
    project = addItem(project, parent)
  }
  const { container } = show(project)
  const shown = [...container.querySelectorAll('.doc-outline li')].map((li) => {
    const lists: string[] = []
    for (let ol = li.closest('ol'); ol; ol = ol.parentElement!.closest('ol')) lists.unshift(ol.type)
    return [li.querySelector('p, summary')!.textContent!.replace('Decision: ', ''), lists.join('')]
  })
  expect(shown).toEqual(outline(project).map((l) => [l.item.values.text, '1ai1a'.slice(0, l.depth + 1)]))
  expect(screen.getByText('Does the plant slide out?').textContent).toBe('Decision: Does the plant slide out?')
})

it('puts KSAs under their line only when the pack asks for them', () => {
  const { container, unmount } = show(sample)
  expect(container.querySelector('.doc-ksas')).toBeNull()
  unmount()

  show(sample, derivation)
  const line = screen.getByText('Measure the width of the current pot')
  expect(line.nextElementSibling!.textContent).toBe('A: Know how to read a tape measure')
  expect(screen.getAllByText((_, el) => el!.matches('li') && el!.textContent === 'A: Know how to judge resistance by feel')).toHaveLength(2)
})

it('colors only the letter of a KSA that is written, in the outline and the drawing', () => {
  const rot = ksas(sample).find((k) => k.values.text === 'signs of root rot')!
  const letters = (project: Project, step: typeof analysis) => {
    const { container, unmount } = show(project, step)
    const found = [...container.querySelectorAll<HTMLElement>('.letter')].map((el) => [el.textContent, el.dataset.type, el.parentElement!.textContent])
    unmount()
    return found
  }
  const skill = setValue(sample, rot.id, 'type', 'S')
  expect(letters(skill, derivation)).toContainEqual(['S:', 'S', 'S: Know how to signs of root rot'])
  const drawn = steps.find((s) => s.document.parts.some((p) => p.type === 'hierarchy'))!
  expect(letters(sample, drawn)).toHaveLength(ksas(sample).length) // and no task
  expect(letters(setValue(sample, rot.id, 'text', ''), drawn)).toHaveLength(ksas(sample).length - 1)
})

it('says which part is empty when asked to write it', async () => {
  const user = userEvent.setup()
  const { onEdit } = show(blankProject('sample'))
  expect(screen.queryByRole('navigation')).toBeNull()
  await user.click(screen.getByRole('button', { name: 'Fill it in: Trigger' }))
  await user.click(screen.getByRole('button', { name: 'Fill it in: outline' }))
  expect(onEdit.mock.calls).toMatchObject([[{ type: 'field', field: 'trigger' }], [{ type: 'outline' }]])
})

it('says beside Print what is unfinished, and opens the first of it', async () => {
  const user = userEvent.setup()
  const { onEdit, unmount } = show(sample)
  expect(screen.getByText('Nothing is blank or waiting for review')).toBeTruthy()
  unmount()

  const line = childrenOf(sample, childrenOf(sample)[0]!.id)[0]!
  const blank = show(setValue(sample, line.id, 'text', ''))
  await user.click(screen.getByRole('button', { name: /^1 blank/ }))
  expect(blank.onEdit).toHaveBeenCalledWith(expect.objectContaining({ type: 'outline' }), line.id)
  expect(onEdit).not.toHaveBeenCalled()
  blank.unmount()

  const changed = show(setValue(sample, line.id, 'text', 'Measure it'), derivation)
  await user.click(screen.getByRole('button', { name: /^1 item to review/ }))
  expect(changed.onReview.mock.calls[0]![0].link.to).toBe(line.id)
})

it('jumps to a task, opening it when it is collapsed', async () => {
  const { details } = show(sample)
  const task = details('Check the roots')
  expect(task.open).toBe(true)
  task.open = false
  const hash = location.hash
  await userEvent.click(
    within(screen.getByRole('navigation', { name: 'On this page' })).getByRole('button', { name: 'Check the roots' }),
  )
  expect(task.open).toBe(true)
  expect(document.activeElement).toBe(task.firstElementChild)
  expect(scrolled.mock.contexts).toEqual([task.firstElementChild])
  expect(location.hash).toBe(hash)
})

it('opens collapsed tasks to print, then closes only those', async () => {
  const { container, details } = show(sample)
  const print = vi.spyOn(window, 'print').mockImplementation(() => {})
  await userEvent.click(screen.getByRole('button', { name: 'Print or save as PDF' }))
  expect(print).toHaveBeenCalledOnce()

  details('Water the plant').open = false
  fireEvent(window, new Event('beforeprint'))
  expect(container.querySelectorAll('details:not([open])')).toHaveLength(0)
  fireEvent(window, new Event('afterprint'))
  expect([...container.querySelectorAll('details:not([open])')]).toEqual([details('Water the plant')])
})

it('marks the KSAs whose line has changed', () => {
  expect(show(sample, derivation).container.querySelector('.doc-review')).toBeNull()
  const step = childrenOf(sample, childrenOf(sample)[0]!.id)[0]!
  const { container } = show(setValue(sample, step.id, 'text', 'Measure the pot'), derivation)
  const flagged = [...container.querySelectorAll('.doc-review')].map((el) => el.parentElement!.textContent)
  expect(flagged).toEqual(['A: Know how to read a tape measure Needs review'])
})

it('counts a task or KSA with no text as a blank wherever it is shown', () => {
  const task = childrenOf(sample)[0]!.id
  const ksa = ksas(sample)[0]!.id
  const p = setValue(setValue(sample, task, 'text', ''), ksa, 'text', ' ')
  expect(blanksIn(p, steps.find((s) => s.id === 'hierarchy')!).map((b) => b.id)).toEqual([task, ksa])
  expect(blanksIn(p, derivation).map((b) => b.id)).toEqual([task, ksa])
})

it('shows an objective for everything above the line, and opens a blank at its field', async () => {
  const objectives = steps.find((s) => s.id === 'objectives')!
  const { container, unmount } = show(sample, objectives)
  expect(screen.getByText('Nothing is blank or waiting for review')).toBeTruthy()
  expect([...container.querySelectorAll('.doc-objective h4')].map((h) => h.textContent)).toEqual(
    ['Task 1', 'Task 2', 'Task 3', 'Task 4', 'Task 5', 'KSA 1', 'KSA 2', 'KSA 3', 'KSA 4'],
  )
  expect(container.textContent).toContain('Inside a task')
  expect(container.textContent).toContain('1. Gather supplies')
  unmount()

  const task = childrenOf(sample)[1]!.id
  const { onEdit } = show(writeObjective(sample, task, 'accuracy', ''), objectives)
  await userEvent.click(screen.getByRole('button', { name: /^1 blank/ }))
  expect(onEdit).toHaveBeenCalledWith({ type: 'objectives', section: 'tasks' }, task, 'accuracy')
})

it('numbers the tasks a KSA goes in as their objectives are, and asks for KSAs when there are none', () => {
  const objectives = steps.find((s) => s.id === 'objectives')!
  const [first] = childrenOf(sample)
  const { container, unmount } = show(setValue(sample, first!.id, 'entering', 'yes'), objectives)
  expect(container.textContent).toContain('Inside which task?1. Remove the plant')
  unmount()

  const bare = { ...sample, items: sample.items.filter((i) => i.kind !== 'ksa' && i.values.of !== 'ksa') }
  expect(blanksIn(bare, objectives)).toEqual([{ part: { type: 'ksaList' } }])
  show(bare, objectives)
  expect(screen.getByRole('button', { name: /^Fill it in: KSAs/ })).toBeTruthy()
})
