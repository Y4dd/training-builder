import { useLayoutEffect, useRef, type CSSProperties, type KeyboardEvent, type MouseEvent } from 'react'
import {
  addItem, childrenOf, moveItem, newItem, outline, removeItem, setKind, setValue,
  type Item, type Kind, type Move, type OutlineLine, type Project,
} from './model'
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

const textBox = (id: string) => document.getElementById(`outline-${id}`) as HTMLTextAreaElement | null

function focusText(id: string, start = Infinity, end = start) {
  const box = textBox(id)
  if (!box) return
  box.focus()
  box.setSelectionRange(Math.min(start, box.value.length), Math.min(end, box.value.length))
}

/** Focuses the row, not its text, so a touch keyboard doesn't open over the outline and the Undo offer. */
const focusRow = (id: string) => textBox(id)?.closest('li')?.focus()

export function OutlineEditor({ project, update }: { project: Project; update: (fn: (p: Project) => Project) => void }) {
  const lines = outline(project)
  const addTask = useRef<HTMLButtonElement>(null)

  // Moving a row in the DOM can drop its focus and caret, so each change says where they go once it is drawn.
  const afterDraw = useRef<(() => void) | null>(null)
  useLayoutEffect(() => {
    afterDraw.current?.()
    afterDraw.current = null
  })
  const change = (fn: (p: Project) => Project, then: () => void) => {
    afterDraw.current = then
    update(fn)
  }

  const add = (parent?: string, after?: string) => {
    const item = newItem(parent ? 'step' : 'task', {}, parent)
    change((p) => addItem(p, item, after), () => focusText(item.id))
  }

  const canMove = (id: string, move: Move) => moveItem(project, id, move) !== project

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
      if (canMove(item.id, move)) {
        change((p) => moveItem(p, item.id, move), () => focusText(item.id, selectionStart, selectionEnd))
      }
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
    change((p) => moveItem(p, id, move), () => (button.disabled ? focusRow(id) : button.focus()))
  }

  const placeholder = ({ item }: OutlineLine) => {
    if (item.kind === 'decision') return 'A question to answer'
    if (lines.some((l) => l.item.id === item.parent && l.item.kind === 'decision')) return 'If yes, …'
    return NAMES[item.kind]
  }

  return (
    <div className="outline-editor">
      {lines.length === 0 ? (
        <p>Add the first task, press Enter for the next one, then nest steps and decisions under each.</p>
      ) : (
        <p className="outline-help muted small">
          <kbd>Enter</kbd> adds a line. <kbd>Alt</kbd> (Option on a Mac) with the arrow keys moves, nests or un-nests it.{' '}
          <kbd>Backspace</kbd> removes an empty one.
        </p>
      )}
      <ul className="outline-list">
        {lines.map((line, at) => {
          const { item, depth, number, path } = line
          const text = item.values.text ?? ''
          return (
            <li key={item.id} tabIndex={-1} data-kind={item.kind} style={{ '--depth': depth } as CSSProperties}>
              <span className="outline-number" aria-hidden="true">{number}.</span>
              <div className="outline-text" data-text={text}>
                <textarea
                  id={`outline-${item.id}`}
                  rows={1}
                  aria-label={`${NAMES[item.kind]} ${path}`}
                  placeholder={placeholder(line)}
                  value={text}
                  onKeyDown={(e) => onKeyDown(e, item, at)}
                  onChange={(e) => {
                    const { value, selectionStart, selectionEnd } = e.target
                    const set = (p: Project) => setValue(p, item.id, 'text', value.replaceAll('\n', ' '))
                    // Text that differs from what was typed sends the caret to the end.
                    if (value.includes('\n')) change(set, () => focusText(item.id, selectionStart, selectionEnd))
                    else update(set)
                  }}
                />
              </div>
              <div className="outline-tools">
                {item.kind !== 'task' && (
                  <select
                    className="outline-kind"
                    aria-label={`Type of line ${path}`}
                    value={item.kind}
                    onChange={(e) => {
                      const kind = e.target.value as Kind
                      update((p) => setKind(p, item.id, kind))
                    }}
                  >
                    <option value="step">Step</option>
                    <option value="decision">Decision</option>
                  </select>
                )}
                <div className="outline-actions">
                  {MOVES.map(({ move, label, icon }) => (
                    <Action
                      key={move}
                      label={label(path)}
                      icon={icon}
                      disabled={!canMove(item.id, move)}
                      onClick={(e) => onMoveClick(e, item.id, move)}
                    />
                  ))}
                  <Action label={`Add a step inside ${path}`} icon={ADD_INSIDE} onClick={() => add(item.id)} />
                  <Action label={`Remove ${path}`} icon={REMOVE} danger onClick={() => remove(at, focusRow)} />
                </div>
              </div>
              {item.kind === 'decision' && !childrenOf(project, item.id).length && (
                <p className="outline-prompt muted small">
                  Add one line per option, such as “If yes, …”
                  <button type="button" className="quiet" aria-label={`Add an option to ${path}`} onClick={() => add(item.id)}>
                    Add an option
                  </button>
                </p>
              )}
            </li>
          )
        })}
      </ul>
      <button type="button" ref={addTask} className="button" onClick={() => add()}>Add a task</button>
    </div>
  )
}

function Action(props: {
  label: string
  icon: string
  disabled?: boolean
  danger?: boolean
  onClick: (e: MouseEvent<HTMLButtonElement>) => void
}) {
  return (
    <button
      type="button"
      className={props.danger ? 'quiet danger' : 'quiet'}
      aria-label={props.label}
      title={props.label}
      disabled={props.disabled}
      onClick={props.onClick}
    >
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
        <path d={props.icon} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  )
}
