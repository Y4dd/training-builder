import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode, useState } from 'react'
import { afterEach, expect, it } from 'vitest'
import { addItem, blankProject, newItem, outline, type Project } from './model'
import { OutlineEditor } from './OutlineEditor'

let project: Project
afterEach(cleanup)

/** 1 Prepare (1.a Wash, 1.b Is it dry?), 2 Finish */
function small(): Project {
  const prepare = newItem('task', { text: 'Prepare' })
  return [
    prepare,
    newItem('step', { text: 'Wash' }, prepare.id),
    newItem('decision', { text: 'Is it dry?' }, prepare.id),
    newItem('task', { text: 'Finish' }),
  ].reduce((p, item) => addItem(p, item), blankProject('test'))
}

function Editor({ start }: { start: Project }) {
  const [p, setP] = useState(start)
  project = p
  return <OutlineEditor project={p} update={setP} />
}

function setup(start = small()) {
  render(<StrictMode><Editor start={start} /></StrictMode>)
  return userEvent.setup()
}

const lines = () => outline(project).map((l) => `${l.path} ${l.item.values.text ?? ''}`.trim())
const box = (name: string) => screen.getByRole('textbox', { name }) as HTMLTextAreaElement
const button = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement

it('starts empty with a way to add the first task', async () => {
  const user = setup(blankProject('test'))
  await user.click(button('Add a task'))
  expect(document.activeElement).toBe(box('Task 1'))
  await user.keyboard('Gather{Enter}Mix')
  expect(lines()).toEqual(['1 Gather', '2 Mix'])
})

it('adds a sibling below on Enter and focuses it', async () => {
  const user = setup()
  await user.click(box('Step 1.a'))
  await user.keyboard('{Enter}Rinse')
  expect(lines()).toEqual(['1 Prepare', '1.a Wash', '1.b Rinse', '1.c Is it dry?', '2 Finish'])
  expect(document.activeElement).toBe(box('Step 1.b'))
})

it('moves with Alt and the arrows, keeping the focus and the caret', async () => {
  const user = setup()
  const line = box('Step 1.a')
  await user.click(line)
  const moves = [
    ['ArrowDown', ['1 Prepare', '1.a Is it dry?', '1.b Wash', '2 Finish']],
    ['ArrowRight', ['1 Prepare', '1.a Is it dry?', '1.a.i Wash', '2 Finish']],
    ['ArrowLeft', ['1 Prepare', '1.a Is it dry?', '1.b Wash', '2 Finish']],
    ['ArrowUp', ['1 Prepare', '1.a Wash', '1.b Is it dry?', '2 Finish']],
  ] as const
  for (const [key, expected] of moves) {
    line.setSelectionRange(1, 3)
    await user.keyboard(`{Alt>}{${key}}{/Alt}`)
    expect(lines()).toEqual(expected)
    expect(document.activeElement).toBe(line)
    expect([line.selectionStart, line.selectionEnd]).toEqual([1, 3])
  }
})

it('leaves Tab alone', async () => {
  const user = setup()
  const before = project
  await user.click(box('Step 1.a'))
  await user.tab()
  expect(document.activeElement).toBe(screen.getByRole('combobox', { name: 'Type of line 1.a' }))
  expect(project).toBe(before)
})

it('removes an empty line on Backspace, but not one with lines inside', async () => {
  const user = setup()
  await user.click(box('Step 1.a'))
  await user.keyboard('{Enter}')
  fireEvent.keyDown(box('Step 1.b'), { key: 'Backspace', repeat: true })
  expect(lines()).toHaveLength(5)
  await user.keyboard('{Backspace}')
  expect(lines()).toEqual(['1 Prepare', '1.a Wash', '1.b Is it dry?', '2 Finish'])
  expect(document.activeElement).toBe(box('Step 1.a'))
  expect(box('Step 1.a').selectionStart).toBe(4)

  await user.clear(box('Task 1'))
  await user.keyboard('{Backspace}')
  expect(lines()).toHaveLength(4)
})

it('switches a step to a decision and prompts for its options', async () => {
  const user = setup()
  await user.click(box('Task 1'))
  expect(screen.queryByRole('combobox', { name: 'Type of line 1' })).toBeNull()
  await user.click(box('Step 1.a'))
  await user.selectOptions(screen.getByRole('combobox', { name: 'Type of line 1.a' }), 'Decision')
  expect(box('Decision 1.a')).toBeTruthy()
  await user.click(button('Add an option to 1.a'))
  expect(document.activeElement).toBe(box('Step 1.a.i'))
  expect(screen.queryByRole('button', { name: 'Add an option to 1.a' })).toBeNull()
})

it('moves, nests, adds and removes with the buttons', async () => {
  const user = setup()
  expect(screen.queryByRole('button', { name: /^Move/ })).toBeNull() // only the line in use shows them
  await user.click(box('Task 1'))
  expect(button('Move 1 up').disabled).toBe(true)
  expect(button('Un-nest 1').disabled).toBe(true)
  await user.click(box('Step 1.a'))
  expect(button('Nest 1.a under the line above').disabled).toBe(true)
  expect(button('Move 1.a down').disabled).toBe(false)
  await user.click(box('Task 2'))
  expect(button('Move 2 down').disabled).toBe(true)

  await user.click(button('Nest 2 under the line above'))
  expect(lines()).toEqual(['1 Prepare', '1.a Wash', '1.b Is it dry?', '1.c Finish'])
  await user.click(button('Move 1.c up'))
  expect(document.activeElement).toBe(button('Move 1.b up'))
  await user.click(button('Move 1.b up'))
  expect(document.activeElement).toBe(box('Step 1.a').closest('li'))
  await user.click(button('Add a step inside 1.a'))
  expect(document.activeElement).toBe(box('Step 1.a.i'))
  await user.click(box('Task 1'))
  await user.click(button('Remove 1'))
  expect(lines()).toEqual([])
  expect(document.activeElement).toBe(button('Add a task'))
})

it('turns a pasted list into lines, nested by its indents and without its numbers', async () => {
  const user = setup()
  await user.click(box('Step 1.a'))
  await user.paste(' well\n')
  expect(lines()[1]).toBe('1.a Wash well')
  await user.keyboard('{Enter}')
  await user.paste('1. Rinse\n\ta) Cold water\n\t\t- Ten seconds\n\tb) Warm water\n2 cups of soap\n')
  expect(lines()).toEqual([
    '1 Prepare', '1.a Wash well', '1.b Rinse', '1.b.i Cold water', '1.b.i.1 Ten seconds', '1.b.ii Warm water',
    '1.c 2 cups of soap', '1.d Is it dry?', '2 Finish',
  ])
  expect(document.activeElement).toBe(box('Step 1.c'))
})

it('goes from line to line with the arrow keys and says where a move ended', async () => {
  const user = setup()
  await user.click(box('Step 1.a'))
  await user.keyboard('{ArrowDown}')
  expect(document.activeElement).toBe(box('Decision 1.b'))
  await user.keyboard('{Alt>}{ArrowUp}{/Alt}')
  expect(screen.getByRole('status').textContent).toBe('Moved to 1.a.')
  await user.keyboard('{Alt>}{ArrowUp}{/Alt}')
  expect(screen.getByRole('status').textContent).toBe('It can’t move further that way.')
})

it('keeps the text after the caret last, and knows Word’s markers from ordinary text', async () => {
  const user = setup()
  const wash = box('Step 1.a') as HTMLTextAreaElement
  await user.click(wash)
  wash.setSelectionRange(2, 2)
  await user.paste('it\n§\tRinse\no\tDry\n(a) Fold\n1.1\tStack\n1.5 cups of fre')
  expect(lines().slice(1, 7)).toEqual(['1.a Wait', '1.b Rinse', '1.c Dry', '1.d Fold', '1.e Stack', '1.f 1.5 cups of fresh'])
})

it('puts a list pasted at the start of a filled line above it, and leaves that line alone', async () => {
  const user = setup()
  const wash = box('Step 1.a')
  const id = outline(project)[1]!.item.id
  await user.click(wash)
  wash.setSelectionRange(0, 0)
  await user.paste('Rinse\n  Cold water\nDry')
  expect(lines()).toEqual(['1 Prepare', '1.a Rinse', '1.a.i Cold water', '1.b Dry', '1.c Wash', '1.d Is it dry?', '2 Finish'])
  expect(outline(project).find((l) => l.item.id === id)!.item.values.text).toBe('Wash')
  expect(document.activeElement).toBe(box('Step 1.c'))
})

it('gives each line one Tab stop for its type and buttons', async () => {
  const user = setup()
  await user.click(box('Step 1.a'))
  await user.tab()
  await user.keyboard('{ArrowRight}')
  expect(document.activeElement).toBe(button('Move 1.a down'))
  await user.tab()
  expect(document.activeElement).toBe(box('Decision 1.b'))
})
