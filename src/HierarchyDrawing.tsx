import { useEffect, useMemo, useRef } from 'react'
import { direct, enteringOf, members, nameOf, needs } from './hierarchy'
import { layout } from './layout'
import { find, type Project } from './model'
import type { LineLabels } from './pack'
import './hierarchy.css'

/** The drawing, with the same facts as a nested list for screen readers. */
export function HierarchyDrawing({ project, line, current, onPick }: {
  project: Project
  line?: LineLabels | undefined
  current?: string | undefined
  onPick?: (id: string) => void
}) {
  const scroller = useRef<HTMLDivElement>(null)
  const drawing = useMemo(() => layout(project, line), [project, line])
  const before = useMemo(() => direct(needs(project)), [project])
  const { width, height, boxes, frame } = drawing

  const here = boxes.find((b) => b.id === current)
  const middle = here && (here.x + here.width / 2) / width
  useEffect(() => {
    const el = scroller.current!
    if (middle !== undefined) el.scrollLeft = middle * el.scrollWidth - el.clientWidth / 2
  }, [middle])

  const taught = boxes.some((b) => b.entering !== 'yes')
  return (
    <div className="hierarchy">
      <div className="hierarchy-scroll" ref={scroller} role="region" aria-label="Drawing" tabIndex={0}>
        <svg
          viewBox={`0 0 ${width} ${height}`}
          style={{ maxWidth: width, minWidth: width * 0.8 }}
          aria-hidden="true"
          className={onPick && 'hierarchy-pick'}
        >
          {frame && (
            <>
              <rect className="hierarchy-frame" {...frame} rx={6} />
              <text x={width / 2} y={21} textAnchor="middle" className="hierarchy-label">All tasks</text>
            </>
          )}
          {drawing.line !== null && (
            <g className="hierarchy-line">
              <path d={`M0 ${drawing.line}H${width}`} />
              {taught && <text x={2} y={drawing.line - 5}>{line!.above}</text>}
              <text x={2} y={drawing.line + 15}>{line!.below}</text>
            </g>
          )}
          {drawing.strokes.map((s, i) => (
            <path key={i} d={s.d} className={current && s.ids.includes(current) ? 'hierarchy-stroke is-near' : 'hierarchy-stroke'} />
          ))}
          {drawing.arrows.map((a, i) => (
            <path key={i} className="hierarchy-arrow" d={`M${a.x} ${a.y}l-4 ${a.down ? -8 : 8}h8z`} />
          ))}
          {boxes.map((b) => (
            <g
              key={b.id}
              className={`hierarchy-box${b.task ? ' is-task' : ''}${b.id === current ? ' is-current' : ''}`}
              data-entering={line ? b.entering : undefined}
              onClick={onPick && (() => onPick(b.id))}
            >
              <rect x={b.x} y={b.y} width={b.width} height={b.height} rx={4} />
              <text textAnchor="middle" x={b.x + b.width / 2} y={b.y + b.height / 2 - (b.lines.length - 1) * 8.5 + 5}>
                {b.lines.map((text, i) => <tspan key={i} x={b.x + b.width / 2} dy={i ? 17 : 0}>{text}</tspan>)}
              </text>
            </g>
          ))}
        </svg>
      </div>
      <ul className="visually-hidden">
        {members(project).map((item) => {
          const firsts = before.get(item.id)!
          const entering = line && enteringOf(item)
          return (
            <li key={item.id}>
              {nameOf(item)}
              {entering && ` (${line[entering === 'yes' ? 'below' : entering === 'no' ? 'above' : 'partly']})`}
              {firsts.length > 0 && (
                <>. Learned first: <ul>{firsts.map((id) => <li key={id}>{nameOf(find(project, id)!)}</li>)}</ul></>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
