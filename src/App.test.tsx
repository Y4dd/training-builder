import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { App } from './App'
import { blankProject, ksas, parseProject } from './model'
import { sampleProject } from './sample'
import { KEY, save } from './storage'

const saved = () => parseProject(localStorage.getItem(KEY)!)
const file = (text: string) => new File([text], 'project.json', { type: 'application/json' })
const main = () => within(screen.getByRole('main'))

beforeEach(() => {
  localStorage.clear()
  location.hash = ''
  window.scrollTo = vi.fn() as never
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true }
})

async function go(name: RegExp) {
  await userEvent.click(within(screen.getByRole('navigation', { name: 'Steps' })).getByRole('link', { name }))
}

it('carries the outline into the KSAs and flags them when a step changes', async () => {
  const user = userEvent.setup()
  save(sampleProject('sample'))
  render(<App />)

  await go(/task outline/i)
  const step = main().getByDisplayValue('Measure the width of the current pot')
  await user.type(step, ' in cm')
  expect(screen.getAllByText('1 to review').length).toBeGreaterThan(0)
  expect(ksas(saved()).map((k) => k.values.text)).toEqual(ksas(sampleProject('sample')).map((k) => k.values.text))

  await go(/unique ksas/i)
  await user.click(main().getByRole('button', { name: /still right/i }))
  expect(screen.queryByText('1 to review')).toBeNull()
})

it('starts a training, saves it, and finds it again', async () => {
  const user = userEvent.setup()
  const { unmount } = render(<App />)
  await user.click(screen.getByRole('button', { name: 'Start a training' }))
  await user.type(await screen.findByLabelText('What they will learn to do'), 'Tie a knot')
  unmount()
  render(<App />)
  expect(screen.getByLabelText('What they will learn to do')).toHaveProperty('value', 'Tie a knot')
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
  await go(/task outline/i)
  await user.click(main().getAllByRole('button', { name: /^remove/i })[0]!)
  expect(saved().items.length).toBeLessThan(before.items.length)
  await user.click(screen.getByRole('button', { name: 'Undo' }))
  expect(saved()).toEqual(before)
})

it('opens the section where a blank on a finished page is written, even in an earlier step', async () => {
  save(blankProject('sample'))
  location.hash = '#/ksas'
  render(<App />)
  await userEvent.click(screen.getByRole('button', { name: 'Write it: outline' }))
  expect(await screen.findByRole('heading', { level: 1, name: 'Task outline' })).toBeTruthy()
})

it('carries the performance into the T-Pop and checks the answers the way the course asks', async () => {
  const user = userEvent.setup()
  save(blankProject('sample'))
  render(<App />)
  await user.type(screen.getByLabelText('What they will learn to do'), 'Tie a knot')
  await go(/who it is for/i)
  expect(main().getByText(/Tie a knot/)).toBeTruthy()
  await user.type(main().getByLabelText('Learners'), 'Scouts')

  await go(/about the learners/i)
  expect(main().getByText('0 of 16 answered.')).toBeTruthy()
  await user.type(main().getByLabelText('How well do they read?'), 'Well')
  expect(main().getByText('Say more than one word.')).toBeTruthy()
  await user.type(main().getByLabelText('How well do they read?'), ' enough')
  expect(main().queryByText('Say more than one word.')).toBeNull()
  expect(main().getByText('1 of 16 answered.')).toBeTruthy()

  await go(/performance, trigger/i)
  await user.type(main().getByLabelText('What they will learn to do'), ' fast')
  await go(/who it is for/i)
  await user.type(main().getByLabelText('Learners'), ' and leaders')
  expect(main().getByText(/It now says “Tie a knot fast”/)).toBeTruthy() // typing beside it settles nothing
  await user.click(main().getByRole('button', { name: /still right/i }))
  expect(screen.queryByText(/to review/)).toBeNull()
})

it('sets what comes first, blocks a loop, and shows the review where it can be settled', async () => {
  const user = userEvent.setup()
  save(sampleProject('sample'))
  render(<App />)
  await go(/what comes first/i)
  await user.selectOptions(main().getByLabelText('Go to box'), 'Repot the plant')
  expect(main().getByRole('checkbox', { name: 'Remove the plant' })).toHaveProperty('checked', true)
  await user.click(main().getByRole('checkbox', { name: 'Gather supplies' }))
  await user.selectOptions(main().getByLabelText('Go to box'), 'Gather supplies')
  expect(main().getByRole('checkbox', { name: /Repot the plant/ })).toHaveProperty('disabled', true)

  await go(/task outline/i)
  await user.type(main().getByDisplayValue('Remove the plant'), ' gently')
  const nav = screen.getByRole('navigation', { name: 'Steps' })
  const flagged = [...nav.querySelectorAll('.steps > li')].filter((li) => li.querySelector('.steps-review'))
  expect(flagged.map((li) => li.querySelector('.steps-title')!.textContent)).toEqual(['Learning hierarchy', 'Starting point'])
  await go(/what comes first/i)
  await user.selectOptions(main().getByLabelText('Go to box'), 'Repot the plant (needs review)')
  await user.click(main().getByRole('button', { name: /still right/i }))
  await go(/what they bring/i)
  await user.selectOptions(main().getByLabelText('Go to box'), 'Remove the plant gently (needs review)')
  await user.click(main().getByRole('button', { name: /still right/i }))
  expect(screen.queryByText(/to review/)).toBeNull()
})

it('decides prerequisites with the T-Pop beside them, and shows them on the finished page', async () => {
  const user = userEvent.setup()
  save(sampleProject('sample'))
  render(<App />)
  await go(/what they bring/i)
  expect(main().getByText('About 20 to 75, most of them over 40')).toBeTruthy()
  await user.selectOptions(main().getByLabelText('Go to box'), 'K: Know signs of root rot')
  await user.click(main().getByRole('radio', { name: /^Some of it/ }))
  await user.type(main().getByLabelText(/What do they know/), 'Smell, not color')
  location.hash = '#/prerequisites'
  expect(await main().findByText('K: Know signs of root rot (some of it)')).toBeTruthy()
  expect(main().getByText('Smell, not color')).toBeTruthy()
})
