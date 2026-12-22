import { useEffect, useMemo, useRef, useState } from 'react'
import { direct, enteringOf, members, nameOf, needs } from './hierarchy'
import { LetteredName } from './KsaType'
import { layout } from './layout'
import { find, type Project } from './model'
import type { LineLabels } from './pack'
import './hierarchy.css'

/** The drawing, with the same facts as a nested list for screen readers. */
export function HierarchyDrawing({ project, line, current, flagged, onPick }: {
  project: Project
  line?: LineLabels | undefined
  current?: string | undefined
  flagged?: Set<string>
  onPick?: (id: string) => void
}) {
  const scroller = useRef<HTMLDivElement>(null)
  const [fit, setFit] = useState<boolean>() // undefined until the button is first used, which then stays
  const drawing = useMemo(() => layout(project, line), [project, line])
  const before = useMemo(() => direct(needs(project)), [project])
  const { width, height, boxes, frame } = drawing

  const here = boxes.find((b) => b.id === current) ?? boxes.find((b) => b.task)
  const across = here && (here.x + here.width / 2) / width
  const down = here && (here.y + here.height / 2) / height
  useEffect(() => {
    const el = scroller.current!
    if (across === undefined || down === undefined) return
    el.scrollLeft = across * el.scrollWidth - el.clientWidth / 2
    el.scrollTop = down * el.scrollHeight - el.clientHeight / 2
  }, [across, down, fit])

  // A keyboard stop only when there is something to scroll.
  const [scrolls, setScrolls] = useState(false)
  useEffect(() => {
    if (!window.ResizeObserver) return
    const el = scroller.current!
    const watch = new ResizeObserver(() => setScrolls(el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1))
    watch.observe(el)
    watch.observe(el.firstElementChild!)
    return () => watch.disconnect()
  }, [])

  const taught = boxes.some((b) => b.entering !== 'yes')
  return (
    <div className={fit ? 'hierarchy is-fit' : 'hierarchy'}>
      {(scrolls || fit !== undefined) && (
        <button type="button" className="button hierarchy-fit no-print" onClick={() => setFit(!fit)}>{fit ? 'Actual size' : 'Show it all'}</button>
      )}
      <div className="hierarchy-scroll" ref={scroller} {...(scrolls && { role: 'region', 'aria-label': 'Drawing', tabIndex: 0 })}>
        <svg
          viewBox={`0 0 ${width} ${height}`}
          style={{ width: '100%', maxWidth: width, minWidth: fit ? 0 : width * 0.87 }} // so labels never go under 12px
          aria-hidden="true"
          className={onPick && 'hierarchy-pick'}
        >
          {frame && (
            <>
              <rect className="hierarchy-frame" {...frame} rx={6} />
              <text x={width / 2} y={21} textAnchor="middle">All tasks</text>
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
              className={`hierarchy-box${b.task ? ' is-task' : ''}${flagged?.has(b.id) ? ' is-flagged' : ''}${b.id === current ? ' is-current' : ''}`}
              data-entering={line ? b.entering : undefined}
              onClick={onPick && (() => {
                // Too small to read, it is only a map, so picking a box goes to it.
                if (fit && scroller.current!.querySelector('svg')!.clientWidth < width * 0.6) setFit(false)
                onPick(b.id)
              })}
            >
              <rect x={b.x} y={b.y} width={b.width} height={b.height} rx={4} />
              <text textAnchor="middle" x={b.x + b.width / 2} y={b.y + b.height / 2 - (b.lines.length - 1) * 8.5 + 5}>
                {b.lines.map((text, i) => <tspan key={i} x={b.x + b.width / 2} dy={i ? 17 : 0}>{i ? text : <LetteredName item={find(project, b.id)!} text={text} as="tspan" />}</tspan>)}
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
