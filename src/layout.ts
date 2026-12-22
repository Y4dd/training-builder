// Places the hierarchy: what is learned first sits lower, and prerequisites sit below everything trained,
// so one straight line always separates the two.
import { allBefore, direct, enteringOf, members, nameOf, needs } from './hierarchy'
import type { Entering, Project } from './model'
import type { LineLabels } from './pack'

export type Box = {
  id: string; task: boolean; entering: Entering | undefined
  x: number; y: number; width: number; height: number; lines: string[]
}
/** `ids` are the boxes a stroke joins, the one learned first at the front. */
export type Stroke = { ids: string[]; d: string }
export type Arrow = { x: number; y: number; down: boolean }
export type Drawing = {
  width: number; height: number; boxes: Box[]; strokes: Stroke[]; arrows: Arrow[]
  line: number | null
  frame: { x: number; y: number; width: number; height: number } | null
}

const WIDTH = 152
const GAP = 20
const LINE_HEIGHT = 17
const LETTERS = 19 // that fit a box's width at the drawing's font size
const TRACK = 11
const MOST_IN_ROW = 7 // keeps the text readable when the drawing is scaled to a printed page

export function wrap(text: string): string[] {
  const lines: string[] = []
  for (const word of text.split(/\s+/).flatMap((w) => w.match(new RegExp(`.{1,${LETTERS}}`, 'gu')) ?? [])) {
    const last = lines.at(-1)
    if (last !== undefined && last.length + 1 + word.length <= LETTERS) lines[lines.length - 1] = `${last} ${word}`
    else lines.push(word)
  }
  return lines
}

/** A place in a row: a box, or a gap that a stroke to a higher row passes through. */
type Slot = { x: number; half: number; near: Slot[] }

const isGap = (s: Slot) => s.half < WIDTH / 2
/** How hard two places pull each other into line: a long stroke that stays straight is easiest to follow. */
const pull = (a: Slot, b: Slot) => (isGap(a) && isGap(b) ? 8 : isGap(a) || isGap(b) ? 2 : 1)
const apart = (a: Slot, b: Slot) => a.half + b.half + GAP

/** Strokes from one lower box to the boxes above it. `frame` means the box round all the tasks. */
type Net = { ids: string[]; low: string; tops: string[]; down: boolean; frame: boolean; slots: Map<number, Slot> }

/** The places nearest to `wants` that keep their order and at least `gaps[i]` between i - 1 and i. */
function spread(wants: number[], gaps: number[], weights: number[]): number[] {
  // Weighted least squares: merge neighbours that would overlap and give each run its mean.
  let offset = 0
  const offsets = wants.map((_, i) => (offset += i ? gaps[i]! : 0))
  const runs: { sum: number; weight: number; count: number }[] = []
  wants.forEach((want, i) => {
    runs.push({ sum: (want - offsets[i]!) * weights[i]!, weight: weights[i]!, count: 1 })
    while (runs.length > 1) {
      const [a, b] = [runs.at(-2)!, runs.at(-1)!]
      if (a.sum / a.weight <= b.sum / b.weight) break
      runs.splice(-2, 2, { sum: a.sum + b.sum, weight: a.weight + b.weight, count: a.count + b.count })
    }
  })
  return runs.flatMap((run) => Array<number>(run.count).fill(run.sum / run.weight)).map((x, i) => x + offsets[i]!)
}

/** Moves a row's slots as near as possible to their neighbours without overlap. */
function settle(row: Slot[]) {
  const weight = (s: Slot) => s.near.reduce((sum, n) => sum + pull(s, n), 0)
  const want = new Map(row.map((s) => [s, s.near.length ? s.near.reduce((sum, n) => sum + n.x * pull(s, n), 0) / weight(s) : s.x]))
  row.sort((a, b) => want.get(a)! - want.get(b)!)
  const xs = spread(row.map((s) => want.get(s)!), row.map((s, i) => (i ? apart(row[i - 1]!, s) : 0)), row.map((s) => weight(s) || 1))
  row.forEach((s, i) => { s.x = xs[i]! })
}

/** Lines each gap up with the place its stroke comes from, as far as its neighbours allow. */
function straighten(row: Slot[]) {
  row.forEach((s, i) => {
    if (!isGap(s)) return
    const least = i ? row[i - 1]!.x + apart(row[i - 1]!, s) : -Infinity
    const most = i < row.length - 1 ? row[i + 1]!.x - apart(s, row[i + 1]!) : Infinity
    s.x = Math.max(least, Math.min(most, s.near[0]!.x))
  })
}

/** The nearest x to `x` that no other upright stroke uses, so two never run along each other. */
function clear(x: number, taken: number[]): number {
  for (let n = 0; ; n++) {
    const at = x + (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 6
    if (taken.every((t) => Math.abs(t - at) >= 5)) return at
  }
}

const LETTER = 14 * 0.75 // points, at full size
const LEAST = 8 // points a printed label may shrink to
const MARGIN = 0.6
const TITLE = 1 // inches above the drawing on its page

/** The smallest page that keeps a drawing's labels readable, and how wide to draw it there. All in inches. */
export function printPage(width: number, height: number): { page: [number, number]; width: number } {
  const [w, h] = [width / 96, height / 96]
  const fit = ([pw, ph]: number[]) => Math.min(1, (pw! - 2 * MARGIN) / w, (ph! - 2 * MARGIN - TITLE) / h)
  const sizes: [number, number][] = [[11, 8.5], [8.5, 11], [17, 11], [11, 17]]
  const page = sizes.find((size) => fit(size) * LETTER >= LEAST)
  if (page) return { page, width: w * fit(page) }
  const scale = LEAST / LETTER
  return { page: [Math.max(11, w * scale + 2 * MARGIN), Math.max(8.5, h * scale + 2 * MARGIN + TITLE)], width: w * scale }
}

/** @param labels given when prerequisites go below a line */
export function layout(p: Project, labels?: LineLabels): Drawing {
  const items = members(p)
  const full = needs(p)
  const map = direct(full)
  const neededBy = new Map(items.map((i) => [i.id, items.filter((x) => map.get(x.id)!.includes(i.id)).map((x) => x.id)]))
  const below = new Set(labels ? items.filter((i) => enteringOf(i) === 'yes').map((i) => i.id) : [])

  // Rows: trained tasks, trained KSAs, prerequisite tasks, prerequisite KSAs, each by how much needs them.
  const rows: string[][] = []
  let taskRows = 0
  let lineAt = -1
  for (const under of [false, true]) {
    if (under && below.size > 0) lineAt = rows.length
    for (const task of [true, false]) {
      const group = new Set(items.filter((i) => below.has(i.id) === under && (i.kind === 'task') === task).map((i) => i.id))
      const depths = new Map<string, number>()
      const depth = (id: string, path: string[] = []): number => {
        if (path.includes(id)) return 0 // only a damaged file has a loop
        const known = depths.get(id)
        if (known !== undefined) return known
        const above = neededBy.get(id)!.filter((x) => group.has(x))
        const value = above.length ? 1 + Math.max(...above.map((x) => depth(x, [...path, id]))) : 0
        depths.set(id, value)
        return value
      }
      const levels: string[][] = []
      for (const id of group) (levels[depth(id)] ??= []).push(id)
      for (const level of levels.filter(Boolean)) {
        const size = Math.ceil(level.length / Math.ceil(level.length / MOST_IN_ROW))
        for (let i = 0; i < level.length; i += size) rows.push(level.slice(i, i + size))
      }
      if (task && !under) taskRows = rows.length
    }
  }
  const rowOf = new Map(rows.flatMap((row, r) => row.map((id) => [id, r] as const)))

  // Strokes. A KSA that every task needs gets one arrow to a frame round them all.
  const tasks = items.filter((i) => i.kind === 'task')
  const framed = (id: string) =>
    tasks.length > 2 && !tasks.some((t) => below.has(t.id)) && tasks.every((t) => allBefore(full, t.id).has(id))
    && neededBy.get(id)!.every((x) => tasks.some((t) => t.id === x))
  const nets: Net[] = []
  for (const { id } of items) {
    const upper = neededBy.get(id)!
    const net = { ids: [id, ...upper], low: id, down: false, slots: new Map() }
    if (framed(id)) nets.push({ ...net, tops: [], frame: true })
    else {
      const tops = upper.filter((x) => rowOf.get(x)! < rowOf.get(id)!)
      if (tops.length) nets.push({ ...net, tops, frame: false })
      // Trained, though a prerequisite needs it: its arrow has to come down across the line.
      for (const x of upper.filter((u) => rowOf.get(u)! > rowOf.get(id)!)) {
        nets.push({ ids: [id, x], low: x, tops: [id], down: true, frame: false, slots: new Map() })
      }
    }
  }

  const slots = new Map<string, Slot>(items.map((i) => [i.id, { x: 0, half: WIDTH / 2, near: [] }]))
  const grid = rows.map((row) => row.map((id) => slots.get(id)!))
  const join = (a: Slot, b: Slot) => { a.near.push(b); b.near.push(a) }
  const topRow = (net: Net) => (net.frame ? taskRows - 1 : Math.min(...net.tops.map((t) => rowOf.get(t)!)))
  for (const net of nets) {
    let at = slots.get(net.low)!
    for (let r = rowOf.get(net.low)! - 1; r >= topRow(net); r--) {
      for (const top of net.tops) if (rowOf.get(top) === r) join(at, slots.get(top)!)
      if (r > topRow(net)) {
        const slot: Slot = { x: 0, half: 2, near: [] }
        join(at, slot)
        grid[r]!.push(slot)
        net.slots.set(r, slot)
        at = slot
      }
    }
  }
  for (const row of grid) row.forEach((s, i) => { s.x = (i - (row.length - 1) / 2) * (WIDTH + GAP) })
  for (let pass = 0; pass < 24; pass++) for (const row of pass % 2 ? grid.toReversed() : grid) settle(row)
  for (const row of grid.toReversed()) straighten(row)

  // Where a net leaves its row upward. Several from one box leave side by side.
  const leaves = (net: Net, r: number) => {
    const mine = nets.filter((n) => n.low === net.low)
    return net.slots.get(r)?.x ?? slots.get(net.low)!.x + (mine.indexOf(net) - (mine.length - 1) / 2) * 14
  }
  const crosses = (net: Net, r: number) => r > 0 && r <= rowOf.get(net.low)! && r - 1 >= topRow(net)
  for (let r = rows.length - 1; r > 0; r--) {
    for (const net of nets) {
      const up = net.slots.get(r - 1)
      if (up) up.x = clear(up.x, nets.filter((n) => n !== net && crosses(n, r)).map((n) => leaves(n, r)))
    }
  }

  const hasFrame = nets.some((n) => n.frame)
  const margin = hasFrame ? GAP : 4
  const all = grid.flat()
  const left = Math.min(...all.map((s) => s.x - s.half)) - margin
  for (const s of all) s.x -= left
  const width = all.length ? Math.max(...all.map((s) => s.x + s.half)) + margin : 0

  // Heights, then each gap between rows with a track of its own for strokes that would overlap.
  const texts = new Map(items.map((i) => {
    const lines = wrap(nameOf(i))
    if (labels && enteringOf(i) === 'partly') lines.push(...wrap(`(${labels.partly})`))
    if (labels && !enteringOf(i)) lines.push('(not decided)')
    return [i.id, lines]
  }))
  const heights = rows.map((row) => Math.max(...row.map((id) => texts.get(id)!.length)) * LINE_HEIGHT + 20)
  const tops: number[] = []
  const strokes: Stroke[] = []
  const arrows: Arrow[] = []
  let line: number | null = null
  let y = hasFrame ? 30 : 4

  rows.forEach((_, r) => {
    type Run = { net: Net; from: number; to: { x: number; box: boolean }[]; track: number }
    const ceiling = r ? tops[r - 1]! + heights[r - 1]! : 0
    const runs: Run[] = []
    for (const net of nets) {
      if (!crosses(net, r)) continue
      const from = leaves(net, r)
      const up = net.slots.get(r - 1)
      const to = [
        ...net.tops.filter((t) => rowOf.get(t) === r - 1).map((t) => ({ x: slots.get(t)!.x, box: true })),
        ...(up ? [{ x: up.x, box: false }] : []),
      ]
      if (net.frame && r === taskRows) to.push({ x: from, box: true })
      runs.push({ net, from, to, track: -1 })
    }
    // Strokes into one box arrive side by side, each straight up from where it comes if that is under the box.
    const ends = runs.flatMap((run) => run.to.filter((t) => !t.box).map((t) => t.x))
    for (const id of r ? rows[r - 1]! : []) {
      const x = slots.get(id)!.x
      const into = runs.flatMap((run) => (run.net.tops.includes(id) ? run.to.filter((t) => t.box && t.x === x).map((t) => ({ t, run })) : []))
      into.sort((a, b) => a.run.from - b.run.from)
      const reach = WIDTH / 2 - 12
      const step = Math.min(18, (2 * reach) / Math.max(1, into.length - 1))
      const ports = spread(
        into.map(({ run }) => Math.max(x - reach, Math.min(x + reach, run.from))),
        into.map(() => step),
        into.map(() => 1),
      )
      // Spreading can push the outer ones past the corners.
      const over = Math.max(0, (ports.at(-1) ?? x) - x - reach) - Math.max(0, x - reach - (ports[0] ?? x))
      into.forEach(({ t, run }, i) => {
        t.x = clear(ports[i]! - over, [...ends, ...runs.filter((o) => o !== run).map((o) => o.from)])
        ends.push(t.x)
      })
    }
    const span = (run: Run) => {
      const xs = [run.from, ...run.to.map((t) => t.x)]
      return [Math.min(...xs) - 6, Math.max(...xs) + 6] as const
    }
    const bent = runs.filter((run) => run.to.some((t) => Math.abs(t.x - run.from) > 0.5))
    for (const run of bent.toSorted((a, b) => a.from - b.from)) {
      const [a, b] = span(run)
      let at = 0
      while (bent.some((o) => o.track === at && span(o)[0] < b && span(o)[1] > a)) at++
      run.track = at
    }

    const tracks = Math.max(0, ...bent.map((run) => run.track + 1))
    if (r) y = ceiling + (hasFrame && r === taskRows ? 14 : 0) + 30 + tracks * TRACK
    if (r === lineAt) {
      line = y + (r ? 6 : 20)
      y = line + 28
    }
    tops.push(y)

    for (const { net, from, to, track: at } of runs) {
      const turn = ceiling + (hasFrame && r === taskRows ? 14 : 0) + 18 + at * TRACK
      const end = net.frame && r === taskRows ? ceiling + 14 : ceiling
      const parts = to.map((t) => (Math.abs(t.x - from) > 0.5 ? `M${from} ${turn}H${t.x}V${end}` : `M${from} ${turn}V${end}`))
      strokes.push({ ids: net.ids, d: `M${from} ${y}V${turn}${parts.join('')}` })
      const through = net.slots.get(r - 1)
      if (through) strokes.push({ ids: net.ids, d: `M${through.x} ${ceiling}V${tops[r - 1]}` })
      if (net.down) {
        if (r === rowOf.get(net.low)) arrows.push({ x: from, y, down: true })
      } else for (const t of to) if (t.box) arrows.push({ x: t.x, y: end, down: false })
    }
    y += heights[r]!
  })

  const boxes = items.map((i): Box => {
    const r = rowOf.get(i.id)!
    return {
      id: i.id, task: i.kind === 'task', entering: enteringOf(i),
      x: slots.get(i.id)!.x - WIDTH / 2, y: tops[r]!, width: WIDTH, height: heights[r]!, lines: texts.get(i.id)!,
    }
  })
  const lastTasks = taskRows - 1
  return {
    width, height: y + 4, boxes, strokes, arrows, line,
    frame: hasFrame ? { x: 2, y: 4, width: width - 4, height: tops[lastTasks]! + heights[lastTasks]! + 14 - 4 } : null,
  }
}
