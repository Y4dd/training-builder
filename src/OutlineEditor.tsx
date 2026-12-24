import { useLayoutEffect, useRef, useState, type ClipboardEvent, type CSSProperties, type KeyboardEvent, type MouseEvent } from 'react'
import { Icon } from './Icon'
import {
  addItem, childrenOf, moveItem, newItem, outline, pastedLines, removeItem, setKind, setValue,
  type Item, type Kind, type Move, type OutlineLine, type Project,
} from './model'
import type { GoalWords } from './pack'
import type { Update } from './useProject'
import './outline.css'

const NAMES: Partial<Record<Kind, string>> = { task: 'Task', step: 'Step', decision: 'Decision' }

const MOVE_KEYS: Record<string, Move> = { ArrowUp: 'up', ArrowDown: 'down', ArrowRight: 'in', ArrowLeft: 'out' }

const MOVES: { move: Move; label: (path: string) => string; icon: string }[] = [
  { move: 'up', label: (path) => `Move ${path} up`, icon: 'M8 13V3M4 7l4-4 4 4' },
  { move: 'down', label: (path) => `Move ${path} down`, icon: 'M8 3v10M4 9l4 4 4-4' },
  { move: 'in', label: (path) => `Nest ${path} under the line above`, icon: 'M2 3v10M5 8h9M10 4l4 4-4 4' },
  { move: 'out', label: (path) => `Un-nest ${path}`, icon: 'M14 3v10M11 8H2M6 4 2 8l4 4' },
]
const ADD_INSIDE = 'M3 2v6.5h3M11 5.5v6M8 8.5h6'
const REMOVE = 'M3 4.5h10M6.5 4.5v-2h3v2M4.5 4.5l.5 9h6l.5-9'

const STUCK = 'It can’t move further that way.'

const textBox = (id: string) => document.getElementById(`outline-${id}`) as HTMLTextAreaElement | null

function focusText(id: string, start = Infinity, end = start) {
  const box = textBox(id)
  if (!box) return
  box.focus()
  box.setSelectionRange(Math.min(start, box.value.length), Math.min(end, box.value.length))
}

/** Focuses the row, not its text, so a touch keyboard doesn't open over the outline and the Undo offer. */
const focusRow = (id: string) => textBox(id)?.closest('li')?.focus()

/**
 * The outline of the training, or with `root` the one of a single KSA, which has only steps and decisions.
 * With `words` too, the performances of a goal, some of them too vague to see.
 */
export function OutlineEditor({ project, update, root, words }: { project: Project; update: Update; root?: string; words?: GoalWords }) {
  const [plain, marked]: Kind[] = words ? ['act', 'fuzzy'] : ['step', 'decision']
  const names = words ? { act: words.line, fuzzy: words.vague } as typeof NAMES : NAMES
  const kindUnder = (parent: string | undefined): Kind => (parent ? plain! : 'task')
  const lines = outline(project, root)
  const addTask = useRef<HTMLButtonElement>(null)
  const [said, setSaid] = useState('')
  // Only the row in use has its buttons: with all of them, every line costs seven stops of the Tab key.
  const [focused, setFocused] = useState('')
  const [hovered, setHovered] = useState('')

  // Moving a row in the DOM can drop its focus and caret, so each change says where they go once it is drawn.
  const afterDraw = useRef<(() => void) | null>(null)
  useLayoutEffect(() => {
    afterDraw.current?.()
    afterDraw.current = null
  })
  const change = (fn: (p: Project) => Project, then: () => void, undo?: string) => {
    afterDraw.current = then
    update(fn, undo ? { undo } : undefined)
  }

  const add = (parent?: string, after?: string) => {
    const item = newItem(kindUnder(parent), {}, parent)
    change((p) => addItem(p, item, after), () => focusText(item.id))
  }

  const canMove = (id: string, move: Move) => moveItem(project, id, move) !== project
  const shift = (id: string, move: Move, then: () => void) => {
    if (!canMove(id, move)) return setSaid((was) => (was === STUCK ? `${STUCK}\u00a0` : STUCK)) // changed, or it isn't read out again
    change((p) => moveItem(p, id, move), then)
    setSaid(`Moved to ${outline(moveItem(project, id, move), root).find((l) => l.item.id === id)!.path}.`)
  }

  /** A pasted list becomes lines: the first goes into this one, and the rest follow it. At the start of a filled line they all go above it. */
  const onPaste = (e: ClipboardEvent<HTMLTextAreaElement>, item: Item) => {
    const [first, ...rest] = pastedLines(e.clipboardData.getData('text/plain'))
    if (!first || !rest.length) return
    e.preventDefault()
    const { value, selectionStart, selectionEnd } = e.currentTarget
    const above = value !== '' && selectionEnd === 0 // so the line keeps its text, and the KSAs linked to it
    const top = above ? newItem(kindUnder(item.parent), { text: first.text }, item.parent) : item
    const added: Item[] = []
    const latest = [top.id] // the last line at each depth, which the next one goes after or inside
    for (const { depth, text } of rest) {
      const parent = depth ? latest[depth - 1] : item.parent
      added.push(newItem(kindUnder(parent), { text }, parent))
      latest.splice(depth, Infinity, added.at(-1)!.id)
    }
    const label = `Pasted ${added.length + 1} lines`
    if (above) {
      const put = (p: Project) => ({ ...p, items: p.items.toSpliced(p.items.findIndex((i) => i.id === item.id), 0, top, ...added) })
      return change(put, () => focusText(item.id, 0), label)
    }
    const last = added.at(-1)!
    const caret = last.values.text!.length
    last.values.text += value.slice(selectionEnd) // what followed the caret still follows it
    change(
      (p) => {
        let next = setValue(p, item.id, 'text', value.slice(0, selectionStart) + first.text)
        let after = item.id
        for (const one of added) {
          const beside = one.parent === item.parent
          next = addItem(next, one, beside ? after : undefined)
          if (beside) after = one.id
        }
        return next
      },
      () => focusText(last.id, caret),
      label,
    )
  }

  const remove = (at: number, focus: (id: string) => void) => {
    const next = lines[at - 1] ?? lines.slice(at + 1).find((l) => l.depth === 0)
    change((p) => removeItem(p, lines[at]!.item.id), () => (next ? focus(next.item.id) : addTask.current?.focus()))
  }

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>, item: Item, at: number) => {
    if (e.nativeEvent.isComposing) return
    const { value, selectionStart, selectionEnd } = e.currentTarget
    const move = e.altKey && !e.ctrlKey && !e.metaKey ? MOVE_KEYS[e.key] : undefined
    if (move) {
      e.preventDefault() // even when nothing moves: Alt+Left is the browser's Back
      shift(item.id, move, () => focusText(item.id, selectionStart, selectionEnd))
    } else if (e.key === 'ArrowDown' && selectionStart === value.length && lines[at + 1]) {
      e.preventDefault()
      focusText(lines[at + 1]!.item.id)
    } else if (e.key === 'ArrowUp' && selectionEnd === 0 && lines[at - 1]) {
      e.preventDefault()
      focusText(lines[at - 1]!.item.id, 0)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      add(item.parent, item.id)
    } else if (e.key === 'Backspace' && !e.repeat && !value && !childrenOf(project, item.id).length) {
      // A held key only clears its own line: going on would eat the one above.
      e.preventDefault()
      remove(at, focusText)
    }
  }

  const onMoveClick = (e: MouseEvent<HTMLButtonElement>, id: string, move: Move) => {
    const button = e.currentTarget
    shift(id, move, () => (button.disabled ? focusRow(id) : button.focus()))
  }

  const placeholder = ({ item }: OutlineLine) => {
    if (item.kind === 'decision') return 'A question to answer'
    if (lines.some((l) => l.item.id === item.parent && l.item.kind === 'decision')) return 'If yes, …'
    return words ? words.line : NAMES[item.kind]
  }

  return (
    <div className="outline-editor">
      {lines.length === 0 ? (
        <p>{words ? words.first : root ? 'Add the first step, press Enter for the next one, then nest sub-steps and decisions under it.' : 'Add the first task, press Enter for the next one, then nest steps and decisions under each.'}</p>
      ) : words ? <p className="muted"><span className="outline-help"><kbd>Enter</kbd> adds a line. </span>{words.help}</p> : (
        <p className="outline-help muted">
          <kbd>Enter</kbd> adds a line. <kbd>Alt</kbd> (Option on a Mac) with the arrow keys moves, nests or un-nests it.{' '}
          <kbd>Backspace</kbd> removes an empty one. A pasted list becomes one line each.
        </p>
      )}
      <ul className="outline-list">
        {lines.map((line, at) => {
          const { item, depth, number, path } = line
          const text = item.values.text ?? ''
          const active = item.id === focused || item.id === hovered
          return (
            <li
              key={item.id}
              tabIndex={-1}
              data-kind={words && !depth ? 'task' : item.kind}
              onFocus={() => setFocused(item.id)}
              onPointerEnter={() => setHovered(item.id)}
              onPointerLeave={() => setHovered('')}
              style={{ '--depth': depth } as CSSProperties}
            >
              <span className="outline-number" aria-hidden="true">{number}.</span>
              <div className="outline-text" data-text={text}>
                <textarea
                  id={`outline-${item.id}`}
                  rows={1}
                  aria-label={`${names[item.kind]} ${path}`}
                  placeholder={placeholder(line)}
                  value={text}
                  onKeyDown={(e) => onKeyDown(e, item, at)}
                  onPaste={(e) => onPaste(e, item)}
                  onChange={(e) => {
                    const { value, selectionStart, selectionEnd } = e.target
                    const set = (p: Project) => setValue(p, item.id, 'text', value.replaceAll('\n', ' '))
                    // Text that differs from what was typed sends the caret to the end.
                    if (value.includes('\n')) change(set, () => focusText(item.id, selectionStart, selectionEnd))
                    else update(set)
                  }}
                />
              </div>
              <div
                className="outline-tools"
                data-hover-only={(focused !== item.id && item.kind !== marked) || undefined}
                {...(active && { role: 'toolbar', 'aria-label': `Change ${path}`, onKeyDown: alongToolbar })}
              >
                {(active || item.kind === marked) && item.kind !== 'task' && (
                  <select
                    className="outline-kind"
                    aria-label={`Type of line ${path}`}
                    value={item.kind}
                    onChange={(e) => {
                      const kind = e.target.value as Kind
                      update((p) => setKind(p, item.id, kind))
                    }}
                  >
                    <option value={plain}>{names[plain!]}</option>
                    <option value={marked}>{names[marked!]}</option>
                  </select>
                )}
                {active && (
                  <div className="outline-actions">
                    {MOVES.map(({ move, label, icon }) => (
                      <Action
                        key={move}
                        label={label(path)}
                        icon={icon}
                        disabled={!canMove(item.id, move)}
                        first={item.kind === 'task' && move === MOVES.find((m) => canMove(item.id, m.move))?.move}
                        onClick={(e) => onMoveClick(e, item.id, move)}
                      />
                    ))}
                    <Action
                      label={`Add a ${words ? 'line' : 'step'} inside ${path}`}
                      icon={ADD_INSIDE}
                      first={item.kind === 'task' && !MOVES.some((m) => canMove(item.id, m.move))}
                      onClick={() => add(item.id)}
                    />
                    <Action label={`Remove ${path}`} icon={REMOVE} danger onClick={() => remove(at, focusRow)} />
                  </div>
                )}
              </div>
              {item.kind === marked && !childrenOf(project, item.id).length && (
                <p className="outline-prompt muted">
                  {words ? words.under : 'Add one line per option, such as “If yes, …”'}
                  <button type="button" className="quiet" aria-label={`${words ? words.addUnder : 'Add an option'} to ${path}`} onClick={() => add(item.id)}>
                    {words ? words.addUnder : 'Add an option'}
                  </button>
                </p>
              )}
            </li>
          )
        })}
      </ul>
      <p className="visually-hidden" role="status">{said}</p>
      <button type="button" ref={addTask} className={lines.length || (root && !words) ? 'button' : 'primary'} onClick={() => add(root)}>{words ? words.add : root ? 'Add a step' : 'Add a task'}</button>
    </div>
  )
}

/** One Tab stop for the row's buttons, with the arrow keys between them. */
function alongToolbar(e: KeyboardEvent<HTMLDivElement>) {
  const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
  if (!step || e.altKey) return
  const tools = [...e.currentTarget.querySelectorAll<HTMLElement>('select, button:not(:disabled)')]
  tools[tools.indexOf(document.activeElement as HTMLElement) + step]?.focus()
  e.preventDefault()
}

function Action(props: {
  label: string
  icon: string
  disabled?: boolean
  danger?: boolean
  first?: boolean
  onClick: (e: MouseEvent<HTMLButtonElement>) => void
}) {
  return (
    <button
      type="button"
      className={props.danger ? 'quiet danger' : 'quiet'}
      aria-label={props.label}
      title={props.label}
      tabIndex={props.first ? 0 : -1}
      disabled={props.disabled}
      onClick={props.onClick}
    >
      <Icon d={props.icon} />
    </button>
  )
}
