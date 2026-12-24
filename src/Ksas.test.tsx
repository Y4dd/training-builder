import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { type ComponentType, useState } from 'react'
import { afterEach, expect, it } from 'vitest'
import { KsaDeriver, KsaList, mergeKsa } from './Ksas'
import * as m from './model'
import type { Memory } from './Walker'

afterEach(cleanup)

let now: m.Project

function show(Screen: ComponentType<Parameters<typeof KsaDeriver>[0]>, start: m.Project, memory: Memory = {}) {
  function Wrapper() {
    const [project, setProject] = useState(start)
    now = project
    return <Screen project={project} update={setProject} memory={memory} />
  }
  render(<Wrapper />)
  return userEvent.setup()
}

const [a, b] = [m.newItem('task', { text: 'Boil water' }), m.newItem('step', { text: 'Fill the kettle' })]
const lines = [a, { ...b, parent: a.id }].reduce((p, i) => m.addItem(p, i), m.blankProject('sample'))
const withKsa = m.addKsa(lines, a.id, 'S', 'judge a rolling boil')
const button = (name: RegExp) => screen.getByRole('button', { name })
const ksa = () => m.ksas(now)[0]!
const onThisLine = () => [...document.querySelectorAll('.ksa-here .ksa-label')].map((l) => l.textContent)

it('adds a KSA with Enter, clears the field and stays in it', async () => {
  const user = show(KsaDeriver, lines)
  expect(screen.getByText(/None on this line/)).toBeTruthy()
  await user.type(screen.getByLabelText('Know'), 'kettle parts{Enter}')
  expect(onThisLine()).toEqual(['K Know kettle parts'])
  const field = screen.getByLabelText<HTMLInputElement>('Know')
  expect(field.value).toBe('')
  expect(document.activeElement).toBe(field)
  await user.click(screen.getByRole('radio', { name: 'Skill' }))
  await user.type(screen.getByLabelText('Know how to'), 'pour{Enter}')
  expect(onThisLine()).toEqual(['K Know kettle parts', 'S Know how to pour'])
})

it('goes from the type to the text box with a mouse, but not with the arrow keys or a finger', async () => {
  const user = show(KsaDeriver, lines)
  const box = document.querySelector('.ksa-entry input')
  await user.click(screen.getByRole('radio', { name: /Skill/ }))
  expect(document.activeElement).toBe(box)
  screen.getByRole('radio', { name: /Skill/ }).focus()
  await user.keyboard('{ArrowRight}')
  expect(document.activeElement).toBe(screen.getByRole('radio', { name: /Ability/ }))
  window.matchMedia = ((query: string) => ({ matches: query === '(pointer: coarse)' })) as never
  await user.click(screen.getByRole('radio', { name: /Knowledge/ }))
  Reflect.deleteProperty(window, 'matchMedia')
  expect(document.activeElement).not.toBe(box)
})

it('moves between lines, shows what a line sits under and counts KSAs', async () => {
  const user = show(KsaDeriver, withKsa, { place: { id: a.id, at: 0 } })
  expect(screen.getByRole('option', { name: '1 Boil water (1 KSA)' })).toBeTruthy()
  await user.click(button(/Next line/))
  const status = screen.getByText('Line 2 of 2')
  expect(status.getAttribute('role')).toBe('status')
  const title = screen.getByRole('heading', { level: 2 })
  expect(title.textContent).toBe('Fill the kettle')
  expect(within(title.parentElement!).getByText('1 Boil water')).toBeTruthy()
  expect(document.activeElement).toBe(title) // the button is gone at the last line
  expect(screen.queryByRole('button', { name: /Next line/ })).toBeNull()
  await user.selectOptions(screen.getByLabelText('Go to line'), a.id)
  expect(screen.getByText('Line 1 of 2')).toBeTruthy()
})

it('reuses a KSA, and removing it from a line keeps it', async () => {
  const user = show(KsaDeriver, withKsa) // opens at the second line, the first unfinished one
  const offered = () => [...document.querySelectorAll('datalist option')].map((o) => o.getAttribute('value'))
  expect(offered()).toEqual([]) // there is no knowledge yet
  await user.click(screen.getByRole('radio', { name: 'Skill' }))
  expect(offered()).toEqual(['judge a rolling boil'])
  await user.type(screen.getByLabelText('Know how to'), 'judge a rolling boil{Enter}')
  expect(screen.getByText(/this line now uses it too/)).toBeTruthy()
  expect(m.ksas(now)).toHaveLength(1)
  expect(ksa().links.map((l) => l.to)).toEqual([a.id, b.id])
  await user.click(button(/Remove from this line/))
  expect(ksa().links.map((l) => l.to)).toEqual([a.id])
})

it.each([
  ['deriver', KsaDeriver, 'This line used to say “Boil water”.'], // what it says now is the title above
  ['list', KsaList, 'Line 1 said “Boil water”. It now says “Heat water”.'],
])('shows a changed line in the %s until it is still right', async (_, Screen, note) => {
  const user = show(Screen, m.setValue(withKsa, a.id, 'text', 'Heat water'))
  expect(screen.getByText('Needs review.').parentElement!.textContent).toBe(`Needs review. ${note}`)
  await user.click(button(/Still right/))
  expect(screen.queryByText('Needs review.')).toBeNull()
  expect(ksa().values.text).toBe('judge a rolling boil')
})

it.each([['deriver', KsaDeriver], ['list', KsaList]])('shows a removed line in the %s and removes its link', async (_, Screen) => {
  const user = show(Screen, m.removeItem(m.addKsa(lines, b.id, 'K', 'fill marks'), b.id))
  expect(screen.getByText(/line was removed: “Fill the kettle”/)).toBeTruthy()
  await user.click(button(/Remove the link/))
  expect(screen.queryByText('Needs review.')).toBeNull()
  expect(ksa().links).toEqual([])
})

it('opens where it was left, with a half-typed KSA', async () => {
  const memory: Memory = {}
  const user = show(KsaDeriver, lines, memory)
  await user.click(button(/Next line/))
  await user.type(screen.getByLabelText('Know'), 'half a tho')
  cleanup()
  show(KsaDeriver, lines, memory)
  expect(screen.getByText('Line 2 of 2')).toBeTruthy()
  expect(screen.getByLabelText<HTMLInputElement>('Know').value).toBe('half a tho')
})

it('falls back when the current line goes', async () => {
  let update!: (p: m.Project) => void
  function Wrapper() {
    const [project, setProject] = useState(lines)
    update = setProject
    return <KsaDeriver project={project} update={setProject} memory={{}} />
  }
  const { rerender } = render(<Wrapper />)
  await userEvent.click(button(/Next line/))
  update(m.removeItem(lines, b.id))
  rerender(<Wrapper />)
  expect(await screen.findByText('Line 1 of 1')).toBeTruthy()
})

it('asks for the outline first when it is empty', () => {
  show(KsaDeriver, m.blankProject('sample'))
  expect(screen.getByText(/Write the outline first/)).toBeTruthy()
})

it('edits, retypes and removes a KSA in the list', async () => {
  const user = show(KsaList, withKsa)
  await user.type(screen.getByLabelText('Know how to'), ' safely')
  expect(ksa().values.text).toBe('judge a rolling boil safely')
  await user.selectOptions(screen.getByLabelText('Type'), 'Knowledge')
  expect(ksa().values.type).toBe('K')
  expect(document.activeElement).toBe(screen.getByLabelText('Type'))
  await user.click(button(/Remove/))
  expect(m.ksas(now)).toEqual([])
  expect(document.activeElement).toBe(screen.getByText(/No KSAs yet/))
})

it('changes the type with the keyboard and stays on the menu', async () => {
  const user = show(KsaList, m.addKsa(withKsa, b.id, 'K', 'fill marks'))
  await user.click(screen.getByLabelText('Know how to'))
  await user.tab()
  const menu = document.activeElement as HTMLSelectElement
  expect(menu.value).toBe('S')
  expect(menu.closest('li')!.dataset.used).toBe('true') // narrow screens show the menu only then
  await user.selectOptions(menu, 'K')
  const moved = document.activeElement as HTMLSelectElement
  expect(moved.id).toBe(menu.id)
  expect(moved.isConnected && moved.value).toBe('K')
  await user.tab()
  expect(document.activeElement).toBe(button(/^Remove.*judge a rolling boil/))
})

it('moves to a neighbor after a removal, in the next group if need be', async () => {
  const user = show(KsaList, m.addKsa(m.addKsa(withKsa, a.id, 'K', 'kettle parts'), a.id, 'K', 'fill marks'))
  const onRow = () => document.activeElement!.querySelector('textarea')?.value
  await user.click(button(/^Remove.*fill marks/))
  expect(onRow()).toBe('judge a rolling boil')
  await user.click(button(/^Remove.*judge/))
  expect(onRow()).toBe('kettle parts')
})

it('opens the lines that need a KSA, and marks one with no text', async () => {
  const user = show(KsaList, m.addKsa(m.addKsa(withKsa, b.id, 'S', 'judge a rolling boil'), b.id, 'K', 'fill marks'))
  const lines = button(/^2 lines/)
  expect(lines.getAttribute('aria-expanded')).toBe('false')
  expect(screen.queryByText('1.a Fill the kettle')).toBeNull()
  await user.click(lines)
  expect(lines.getAttribute('aria-expanded')).toBe('true')
  expect(screen.getByText('1 Boil water')).toBeTruthy()
  expect(screen.getByText('1.a Fill the kettle')).toBeTruthy()
  await user.click(lines)
  expect(screen.queryByText('1.a Fill the kettle')).toBeNull()
  await user.clear(screen.getByLabelText('Know'))
  expect(screen.getByText('Not written yet')).toBeTruthy()
  expect(screen.queryByRole('button', { name: /^1 line/ })).toBeNull()
})

it('merges two KSAs edited into the same one', async () => {
  const user = show(KsaList, m.addKsa(m.addKsa(withKsa, a.id, 'S', 'pour'), b.id, 'S', 'pour'))
  const field = screen.getAllByLabelText('Know how to')[1]!
  await user.clear(field)
  await user.type(field, 'Judge a rolling boil')
  const [first, later] = m.ksas(now)
  expect(within(screen.getByText(/looks the same/).closest('li')!).getByRole('textbox').id).toBe(`ksa-${later!.id}`)
  await user.click(button(/Merge them/))
  expect(m.ksas(now).map((k) => k.id)).toEqual([first!.id])
  expect(document.activeElement!.querySelector('textarea')!.id).toBe(`ksa-${first!.id}`)
  expect(ksa().links.map((l) => l.to)).toEqual([a.id, b.id])
  expect(screen.queryByText(/looks the same/)).toBeNull()
})

it('offers one merge for three of the same', async () => {
  const same = ['Pour', 'pour', 'POUR'].map((text) => m.newItem('ksa', { type: 'S', text }))
  const user = show(KsaList, same.reduce((p, k) => m.addItem(p, k), lines))
  await user.click(button(/Merge them/))
  expect(m.ksas(now).map((k) => k.values.text)).toEqual(['Pour'])
})

it('mergeKsa keeps what was seen and repoints links from other items', () => {
  let p = m.addKsa(m.addKsa(withKsa, b.id, 'A', 'pour'), a.id, 'A', 'pour')
  const [keep, drop] = m.ksas(p) as [m.Item, m.Item]
  p = m.link(p, b.id, 'later', drop.id)
  p = m.setValue(p, b.id, 'text', 'Fill it')
  const merged = mergeKsa(p, keep.id, drop.id)
  expect(m.ksas(merged)[0]!.links.map((l) => l.seen)).toEqual(['Boil water', 'Fill the kettle'])
  expect(m.find(merged, b.id)!.links).toEqual([{ field: 'later', to: keep.id, seen: m.ksaLabel(drop) }])
  expect(mergeKsa(p, keep.id, keep.id)).toBe(p)
})
