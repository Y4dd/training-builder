import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { App } from './App'
import { addItem, blankProject, ksas, newItem, parseProject, removeItem } from './model'
import { writeObjective } from './objectives'
import { sampleProject } from './sample'
import { KEY, save } from './storage'

const saved = () => parseProject(localStorage.getItem(KEY)!)
const file = (text: string) => new File([text], 'project.json', { type: 'application/json' })
const main = () => within(screen.getByRole('main'))

beforeEach(() => {
  localStorage.clear()
  location.hash = ''
  window.scrollTo = vi.fn() as never
  Element.prototype.scrollIntoView = vi.fn()
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.open = false
    this.dispatchEvent(new Event('close'))
  }
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true }
})

const nav = () => within(screen.getByRole('navigation', { name: 'Steps' }))

/** Opens a section from the menu, which shows only the current step's sections. */
async function go(step: RegExp, section: RegExp) {
  const list = nav().getAllByRole('listitem').filter((li) => li.querySelector(':scope > a > .steps-title'))
  await userEvent.click(list.find((li) => step.test(li.querySelector('.steps-title')!.textContent!))!.querySelector('a')!)
  await userEvent.click(await nav().findByRole('link', { name: section }))
}

it('carries the outline into the KSAs and flags them when a step changes', async () => {
  const user = userEvent.setup()
  save(sampleProject('sample'))
  render(<App />)

  await go(/^task analysis/i, /task outline/i)
  const step = main().getByDisplayValue('Measure the width of the current pot')
  await user.type(step, ' in cm')
  expect(screen.getAllByText('1 to review').length).toBeGreaterThan(0)
  await go(/ksa derivation/i, /ksas for each/i)
  expect(within(nav().getByRole('link', { name: /ksas for each/i })).queryByText('done')).toBeNull()
  expect(ksas(saved()).map((k) => k.values.text)).toEqual(ksas(sampleProject('sample')).map((k) => k.values.text))

  await go(/ksa derivation/i, /unique ksas/i)
  await user.click(main().getByRole('button', { name: /still right/i }))
  expect(screen.queryByText('1 to review')).toBeNull()
})

it('starts a training, saves it, and finds it again', async () => {
  const user = userEvent.setup()
  const { unmount } = render(<App />)
  await user.click(screen.getByRole('button', { name: 'Start a training' }))
  await user.type(await screen.findByLabelText('What do you want people to do?'), 'Tie a knot')
  unmount()
  render(<App />)
  expect(screen.getByLabelText('What do you want people to do?')).toHaveProperty('value', 'Tie a knot')
})

it('refuses a file that is not a project and keeps the open one', async () => {
  save(sampleProject('sample'))
  render(<App />)
  await userEvent.upload(screen.getByLabelText('Project file'), file('{"hello":1}'))
  expect((await screen.findByRole('alert')).textContent).toMatch(/isn't a project file/)
  expect(saved().name).toBe('Sample: repot a houseplant')
})

it('asks before an import replaces the open project', async () => {
  const user = userEvent.setup()
  save(sampleProject('sample'))
  render(<App />)
  const other = { ...sampleProject('sample'), name: 'Other' }
  await user.upload(screen.getByLabelText('Project file'), file(JSON.stringify(other)))
  expect(await screen.findByText('Replace “Sample: repot a houseplant”?')).toBeTruthy()
  expect(saved().name).toBe('Sample: repot a houseplant')
  await user.click(screen.getByRole('button', { name: 'Replace without exporting' }))
  expect(saved()).toEqual(other)
})

it('follows another tab without saving its work back over it', () => {
  save(sampleProject('sample'))
  render(<App />)
  const theirs = JSON.stringify({ ...sampleProject('sample'), name: 'From the other tab' }, null, 1)
  localStorage.setItem(KEY, theirs)
  act(() => { window.dispatchEvent(new StorageEvent('storage', { key: KEY, newValue: theirs })) })
  expect(screen.getByLabelText('Project name')).toHaveProperty('value', 'From the other tab')
  expect(localStorage.getItem(KEY)).toBe(theirs)
})

it('undoes a removal', async () => {
  const user = userEvent.setup()
  save(sampleProject('sample'))
  const before = saved()
  render(<App />)
  await go(/^task analysis/i, /task outline/i)
  await user.click(main().getByLabelText('Task 1'))
  await user.click(main().getByRole('button', { name: 'Remove 1' }))
  expect(saved().items.length).toBeLessThan(before.items.length)
  await user.click(screen.getByRole('button', { name: 'Undo' }))
  expect(saved()).toEqual(before)
})

it('opens the section where a blank on a finished page is written, even in an earlier step', async () => {
  save(blankProject('sample'))
  location.hash = '#/ksas'
  render(<App />)
  await userEvent.click(screen.getByRole('button', { name: 'Fill it in: outline' }))
  expect(await screen.findByRole('heading', { level: 1, name: 'Task outline' })).toBeTruthy()
})

it('carries the performance into the T-Pop and checks the answers the way the course asks', async () => {
  const user = userEvent.setup()
  save(blankProject('sample'))
  render(<App />)
  await go(/^task analysis/i, /performance, trigger/i)
  await user.type(screen.getByLabelText('What they will learn to do'), 'Tie a knot')
  await go(/^learners/i, /who it is for/i)
  expect(main().getByText(/Tie a knot/)).toBeTruthy()
  await user.type(main().getByLabelText('Learners'), 'Scouts')

  await go(/^learners/i, /about the learners/i)
  expect(main().getByText('0 of 16 answered')).toBeTruthy()
  await user.type(main().getByLabelText('How well do they read?'), 'Well')
  expect(main().getByText('Say more than one word.')).toBeTruthy()
  await user.type(main().getByLabelText('How well do they read?'), ' enough')
  expect(main().queryByText('Say more than one word.')).toBeNull()
  expect(main().getByText('1 of 16 answered')).toBeTruthy()

  await go(/^task analysis/i, /performance, trigger/i)
  await user.type(main().getByLabelText('What they will learn to do'), ' fast')
  await go(/^learners/i, /who it is for/i)
  await user.type(main().getByLabelText('Learners'), ' and leaders')
  expect(main().getByText(/It now says “Tie a knot fast”/)).toBeTruthy() // typing beside it settles nothing
  await user.click(main().getByRole('button', { name: /still right/i }))
  expect(screen.queryByText(/to review/)).toBeNull()
})

it('sets what comes first, blocks a loop, and shows the review where it can be settled', async () => {
  const user = userEvent.setup()
  save(sampleProject('sample'))
  render(<App />)
  await go(/learning hierarchy/i, /what comes first/i)
  await user.selectOptions(main().getByLabelText('Go to box'), 'Repot the plant')
  expect(main().getByRole('checkbox', { name: 'Remove the plant' })).toHaveProperty('checked', true)
  await user.click(main().getByRole('checkbox', { name: 'Gather supplies' }))
  await user.selectOptions(main().getByLabelText('Go to box'), 'Gather supplies')
  expect(main().getByRole('checkbox', { name: /Repot the plant/ })).toHaveProperty('disabled', true)

  await go(/^task analysis/i, /task outline/i)
  await user.type(main().getByDisplayValue('Remove the plant'), ' gently')
  const flagged = [...screen.getByRole('navigation', { name: 'Steps' }).querySelectorAll('.steps > li')].filter((li) => li.querySelector('.steps-review'))
  expect(flagged.map((li) => li.querySelector('.steps-title')!.textContent)).toEqual(['Learning hierarchy', 'Starting point', 'Objectives'])
  await go(/learning hierarchy/i, /what comes first/i)
  await user.selectOptions(main().getByLabelText('Go to box'), 'Repot the plant (needs review)')
  await user.click(main().getByRole('button', { name: /still right/i }))
  await go(/starting point/i, /what they bring/i)
  await user.selectOptions(main().getByLabelText('Go to box'), 'Remove the plant gently (needs review)')
  await user.click(main().getByRole('button', { name: /still right/i }))
  await go(/^objectives/i, /each task/i)
  await user.selectOptions(main().getByLabelText('Go to task'), 'Remove the plant gently (needs review)')
  await user.click(main().getByRole('button', { name: /still right/i }))
  await user.click(nav().getByRole('button', { name: /to review in Objectives/ })) // the KSA trained within it
  const title = main().getByRole('heading', { level: 2, name: 'A Know how to judge resistance by feel' })
  expect(title.querySelector<HTMLElement>('.ksa-type')!.dataset.type).toBe('A')
  await user.click(main().getByRole('button', { name: /still right/i }))
  expect(screen.queryByText(/to review/)).toBeNull()
})

it('decides prerequisites with the T-Pop beside them, and shows them on the finished page', async () => {
  const user = userEvent.setup()
  save(sampleProject('sample'))
  render(<App />)
  await go(/starting point/i, /what they bring/i)
  expect(main().getByText('About 20 to 75, most of them over 40')).toBeTruthy()
  await user.selectOptions(main().getByLabelText('Go to box'), 'K: Know signs of root rot')
  await user.click(main().getByRole('radio', { name: /^Some of it/ }))
  await user.type(main().getByLabelText(/What do they know/), 'Smell, not color')
  location.hash = '#/prerequisites'
  expect(await main().findByText((_, el) => el!.matches('dt') && el!.textContent === 'K: Know signs of root rot (some of it)')).toBeTruthy()
  expect(main().getByText('Smell, not color')).toBeTruthy()
})

it('opens the box behind a review, and comes back to where a walk was left', async () => {
  const user = userEvent.setup()
  save(sampleProject('sample'))
  render(<App />)
  await go(/^task analysis/i, /task outline/i)
  await user.type(main().getByDisplayValue('Remove the plant'), ' gently')
  await user.click(nav().getByRole('button', { name: /to review in Learning hierarchy/ }))
  expect(await main().findByRole('heading', { level: 1, name: 'What comes first' })).toBeTruthy()
  expect(main().getByRole('heading', { level: 2 }).textContent).toBe('Repot the plant')

  await go(/^learners/i, /who it is for/i)
  await go(/learning hierarchy/i, /what comes first/i)
  expect(main().getByRole('heading', { level: 2 }).textContent).toBe('Repot the plant')
})

it('counts a line as looked at without taking the Undo offer away', async () => {
  const user = userEvent.setup()
  save(blankProject('sample'))
  location.hash = '#/task-analysis/outline'
  render(<App />)
  await user.click(main().getByRole('button', { name: 'Add a task' }))
  await user.paste('Boil water\nPour\nServe')
  expect(screen.getByText('Pasted 3 lines')).toBeTruthy()
  await go(/ksa derivation/i, /ksas for each/i)
  expect(main().getByText('0 of 3 looked at')).toBeTruthy()
  await user.click(main().getByRole('button', { name: 'Next line' }))
  expect(main().getByText('1 of 3 looked at')).toBeTruthy()
  expect(screen.getByText('Pasted 3 lines')).toBeTruthy()

  await user.keyboard('{Control>}z{/Control}')
  expect(saved().items.filter((i) => i.kind === 'task').map((i) => i.values.text ?? '')).toEqual([''])
  expect(document.activeElement).toBe(main().getByRole('heading', { level: 1 }))
})

it('lets a message about a bad file go', async () => {
  save(sampleProject('sample'))
  render(<App />)
  await userEvent.upload(screen.getByLabelText('Project file'), file('nope'))
  await userEvent.click(await screen.findByRole('button', { name: 'Dismiss' }))
  expect(screen.queryByRole('alert')).toBeNull()
})

it('undoes with the key from a text box, and goes back to the line that returned', async () => {
  const user = userEvent.setup()
  save(sampleProject('sample'))
  location.hash = '#/task-analysis/outline'
  render(<App />)
  await user.click(main().getByLabelText('Step 1.b'))
  await user.click(main().getByRole('button', { name: 'Remove 1.b' }))
  await user.click(main().getByLabelText('Task 2'))
  await user.keyboard('{Control>}z{/Control}')
  expect(document.activeElement).toBe(main().getByLabelText('Step 1.b').closest('li'))
})

it('opens a carried blank where it is written', async () => {
  save(blankProject('sample'))
  location.hash = '#/tpop'
  render(<App />)
  const [, carried] = main().getAllByRole('button', { name: /^fill it in/i })
  await userEvent.click(carried!)
  expect(document.activeElement).toBe(main().getByLabelText('What they will learn to do'))
})

it('makes the unfinished box the main thing to do at the last one, and still offers the next page', async () => {
  const user = userEvent.setup()
  const two = ['Boil water', 'Pour'].reduce((p, text) => addItem(p, newItem('task', { text })), blankProject('sample'))
  save(two)
  location.hash = '#/prerequisites/decide'
  render(<App />)
  await user.click(main().getByRole('button', { name: 'Next box' }))
  expect(main().getByRole('button', { name: 'Go to an unfinished box' }).className).toBe('primary')
  expect(main().getByRole('link', { name: 'Next: finished page' }).className).toBe('button')
  for (const _ of two.items.filter((i) => i.kind === 'task')) {
    await user.click(main().getByRole('radio', { name: /^no/i }))
    const next = main().queryByRole('button', { name: 'Go to an unfinished box' })
    if (next) await user.click(next)
  }
  await user.click(main().getByRole('button', { name: 'Next box' }))
  expect(main().getByRole('link', { name: 'Next: finished page' }).className).toBe('primary')
})

it('keeps progress made since a paste when the paste is undone, and returns to its line', async () => {
  const user = userEvent.setup()
  const [a, b] = ['Boil water', 'Pour'].map((text) => newItem('task', { text }))
  save(addItem(addItem(blankProject('sample'), a!), b!))
  location.hash = '#/task-analysis/outline'
  render(<App />)
  await user.click(main().getByLabelText('Task 2'))
  await user.paste(' slowly\nServe')
  await go(/ksa derivation/i, /ksas for each/i)
  await user.click(main().getByRole('button', { name: 'Next line' }))
  await go(/^task analysis/i, /task outline/i)
  await user.keyboard('{Control>}z{/Control}')
  expect(document.activeElement).toBe(main().getByLabelText('Task 2').closest('li'))
  expect(saved().items.find((i) => i.id === a!.id)!.values['looked:ksas']).toBe('yes')
})

it('undoes a list pasted above a line, and stays on that line', async () => {
  const user = userEvent.setup()
  save(addItem(blankProject('sample'), newItem('task', { text: 'Pour' })))
  location.hash = '#/task-analysis/outline'
  render(<App />)
  const pour = main().getByLabelText('Task 1') as HTMLTextAreaElement
  await user.click(pour)
  pour.setSelectionRange(0, 0)
  await user.paste('Boil water\nWarm the pot')
  expect(saved().items.filter((i) => i.kind === 'task').map((i) => i.values.text)).toEqual(['Boil water', 'Warm the pot', 'Pour'])
  await user.keyboard('{Control>}z{/Control}')
  expect(saved().items.filter((i) => i.kind === 'task').map((i) => i.values.text)).toEqual(['Pour'])
  expect(document.activeElement).toBe(main().getByLabelText('Task 1'))
})

it('writes a KSA objective from the KSA, and says where it is taught', async () => {
  const user = userEvent.setup()
  const whole = sampleProject('sample')
  save({ ...whole, items: whole.items.filter((i) => i.kind !== 'objective') })
  render(<App />)
  await go(/^objectives/i, /each ksa/i)
  expect(main().getByText('0 of 4 written')).toBeTruthy()
  expect(main().getByText(/Teach trowel, potting mix/)).toBeTruthy() // the part that is not known yet
  const performance = main().getByLabelText('What they will do')
  expect(performance).toHaveProperty('value', 'Tool and supply names')
  expect(saved().items.some((i) => i.kind === 'objective')).toBe(false)

  await user.clear(performance)
  await user.type(performance, 'Understand names')
  expect(main().getByText(/Nobody can see this happen/)).toBeTruthy()
  await user.type(performance, ' (point to each)')
  expect(main().queryByText(/Nobody can see this happen/)).toBeNull()

  await user.click(main().getByRole('button', { name: /^N\/A ?for How fast/ }))
  expect(document.activeElement).toBe(main().getByLabelText('How fast'))
  expect(main().queryByRole('button', { name: /^N\/A ?for How fast/ })).toBeNull()

  await user.click(main().getByRole('radio', { name: 'Inside a task' }))
  await user.click(main().getByRole('checkbox', { name: 'Gather supplies' }))
  expect(main().queryByLabelText('Which part goes in which task?')).toBeNull()
  await user.click(main().getByRole('checkbox', { name: 'Check the roots' }))
  await user.type(main().getByLabelText('Which part goes in which task?'), 'Trowel first')
  const [made] = saved().items.filter((i) => i.kind === 'objective')
  expect(made!.values).toMatchObject({ performance: 'Understand names (point to each)', speed: 'N/A', train: 'within', split: 'Trowel first' })
})

it('opens a blank objective field from the finished page, and lets a stray objective go with Undo', async () => {
  const user = userEvent.setup()
  const p = sampleProject('sample')
  const [gather, remove] = p.items.filter((i) => i.kind === 'task')
  save(removeItem(writeObjective(p, remove!.id, 'accuracy', ''), gather!.id))
  render(<App />)
  location.hash = '#/objectives'
  await user.click(await main().findByRole('button', { name: /^Fill it in: What makes it correct/ }))
  expect(main().getByRole('heading', { level: 2 }).textContent).toBe('Remove the plant')
  expect(document.activeElement).toBe(main().getByLabelText('What makes it correct'))

  expect(main().getByText(/Everything on the supply list must be on the table/)).toBeTruthy()
  await user.click(main().getByRole('button', { name: 'Remove this objective' }))
  expect(main().queryByText(/Everything on the supply list must be on the table/)).toBeNull()
  await user.click(screen.getByRole('button', { name: /^Undo/ }))
  expect(main().getByText(/Everything on the supply list must be on the table/)).toBeTruthy()
})

it('says when there is nothing to write an objective for', async () => {
  const p = sampleProject('sample')
  save({ ...p, items: p.items.map((i) => (i.kind === 'ksa' ? { ...i, values: { ...i.values, entering: 'yes' } } : i)) })
  render(<App />)
  await go(/^objectives/i, /each ksa/i)
  expect(main().getByText(/there is nothing to write here/)).toBeTruthy()
  expect(main().getByRole('link', { name: 'Next: finished page' })).toBeTruthy()
})

it('ties a writing tip to its field', async () => {
  save(blankProject('sample'))
  render(<App />)
  await go(/^learners/i, /about the learners/i)
  const field = main().getByLabelText('How well do they read?')
  await userEvent.type(field, 'Well')
  expect(field.getAttribute('aria-describedby')!.split(' ')).toContain(main().getByText('Say more than one word.').id)
})

it('reopens at the page it was left on, unless the address names one', () => {
  save(sampleProject('sample'))
  location.hash = '#/tpop'
  render(<App />).unmount()
  location.hash = ''
  const again = render(<App />)
  expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('finished page')
  expect(document.title).toMatch(/Learners|T-Pop/)
  again.unmount()
  localStorage.setItem('training-builder:place', '#/gone')
  render(<App />)
  expect(document.title).toContain('Performance analysis')
})
