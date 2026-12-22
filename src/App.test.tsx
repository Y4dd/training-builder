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
  await user.type(await screen.findByLabelText('Performance to be trained'), 'Tie a knot')
  unmount()
  render(<App />)
  expect(screen.getByLabelText('Performance to be trained')).toHaveProperty('value', 'Tie a knot')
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
