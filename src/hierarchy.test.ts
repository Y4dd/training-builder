import { describe as group, expect, it } from 'vitest'
import * as h from './hierarchy'
import { mergeKsa } from './Ksas'
import { layout, wrap, type Drawing } from './layout'
import * as m from './model'
import { sampleProject } from './sample'

const LABELS = { above: 'Taught', below: 'Already known', partly: 'some of it' }
const id = (p: m.Project, text: string) => p.items.find((i) => i.values.text === text)!.id
const names = (p: m.Project, map: h.Needs, text: string) => map.get(id(p, text))!.map((x) => m.find(p, x)!.values.text)
const first = (p: m.Project, a: string, b: string, on = true) => h.setNeedsFirst(p, id(p, b), id(p, a), on)

/** Tasks A, B and C, where A has a step a1. */
function small() {
  let p = m.blankProject('sample')
  for (const text of ['A', 'B', 'C']) p = m.addItem(p, m.newItem('task', { text }))
  p = m.addItem(p, m.newItem('step', { text: 'a1' }, id(p, 'A')))
  p = m.addKsa(p, id(p, 'a1'), 'A', 'count')
  return m.addKsa(p, id(p, 'a1'), 'K', 'numbers')
}

group('what comes first', () => {
  it('puts a KSA under the task whose line needs it', () => {
    const p = small()
    expect(names(p, h.needs(p), 'A')).toEqual(['count', 'numbers'])
    expect(names(p, h.needs(p), 'B')).toEqual([])
  })

  it('leaves out what is already implied', () => {
    const p = first(small(), 'numbers', 'count')
    expect(names(p, h.needs(p), 'A')).toEqual(['count', 'numbers'])
    expect(names(p, h.direct(h.needs(p)), 'A')).toEqual(['count'])
  })

  it('refuses a loop, and takes a relationship back', () => {
    const p = first(first(small(), 'A', 'B'), 'B', 'C')
    expect(first(p, 'C', 'A')).toBe(p)
    expect(first(p, 'A', 'A')).toBe(p)
    expect(names(first(p, 'A', 'B', false), h.needs(first(p, 'A', 'B', false)), 'B')).toEqual([])
  })

  it('goes from the bottom up', () => {
    const p = first(small(), 'numbers', 'count')
    expect(h.bottomUp(p).map((i) => i.values.text)).toEqual(['numbers', 'count', 'A', 'B', 'C'])
  })

  it('flags what came after a reworded task, and one that is no longer a task', () => {
    const p = first(small(), 'A', 'B')
    expect(m.reviews(m.setValue(p, id(p, 'A'), 'text', 'A2'))).toMatchObject([{ link: { field: m.NEEDS_FIRST }, now: 'A2' }])
    const q = first(small(), 'B', 'C')
    const nested = m.moveItem(q, id(q, 'B'), 'in')
    const [review] = m.reviews(nested)
    expect(review).toMatchObject({ was: 'B', now: null })
    expect(m.reviews(m.markReviewed(nested, review!))).toEqual([])
    expect(m.reviews(m.moveItem(nested, id(q, 'B'), 'out'))).toEqual([])
  })
})

group('prerequisites', () => {
  const basis = ['ageRange', 'reading']
  const decided = () => {
    let p = small()
    p = m.setValue(p, m.single(p, 'tpop')!.id, 'ageRange', '20 to 30')
    return h.decide(p, id(p, 'count'), 'yes', basis)
  }

  it('flags a decision when its item is reworded, and clears it when decided again', () => {
    const p = decided()
    expect(m.reviews(p)).toEqual([])
    const reworded = m.setValue(p, id(p, 'count'), 'text', 'count fast')
    expect(m.reviews(reworded)).toMatchObject([{ was: 'A: Know how to count', now: 'A: Know how to count fast' }])
    expect(h.enteringOf(m.find(reworded, id(reworded, 'count fast'))!)).toBe('yes')
    expect(m.reviews(h.decide(reworded, id(reworded, 'count fast'), 'no', basis))).toEqual([])
  })

  it('flags a changed T-Pop answer once, however many decisions there are', () => {
    let p = decided()
    p = h.decide(p, id(p, 'A'), 'no', basis)
    const tpop = m.single(p, 'tpop')!.id
    p = m.setValue(p, tpop, 'reading', 'Sixth grade')
    const [review, ...rest] = m.reviews(p)
    expect(rest).toEqual([])
    expect(review).toMatchObject({ link: { part: 'reading' }, was: '', now: 'Sixth grade' })
    p = h.decide(p, id(p, 'B'), 'no', basis)
    expect(m.reviews(p)).toHaveLength(1)
    expect(m.reviews(m.markReviewed(p, review!))).toEqual([])
  })

  it('survives a merge, without a KSA that comes before itself', () => {
    let p = first(decided(), 'count', 'numbers')
    p = mergeKsa(p, id(p, 'numbers'), id(p, 'count'))
    expect(h.enteringOf(m.ksas(p)[0]!)).toBe('yes')
    expect(m.ksas(p)[0]!.links.some((l) => l.field === m.NEEDS_FIRST)).toBe(false)
    expect(m.reviews(m.setValue(p, m.single(p, 'tpop')!.id, 'reading', 'Sixth grade')).map((r) => r.link.part ?? r.was)).toEqual(['reading', 'A: Know how to count'])
  })
})

it('gives a project saved before the T-Pop existed one, and keeps link parts', () => {
  const p = sampleProject('sample')
  expect(m.parseProject(JSON.stringify(p))).toEqual(p)
  const old = { ...p, items: p.items.filter((i) => i.kind !== 'tpop') }
  expect(m.single(m.parseProject(JSON.stringify(old)), 'tpop')).toBeTruthy()
})

group('the drawing', () => {
  const box = (d: Drawing, x: string) => d.boxes.find((b) => b.id === x)!

  /** Facts that must hold for any drawing. */
  function check(p: m.Project, d: Drawing) {
    for (const a of d.boxes) {
      expect(a.x).toBeGreaterThanOrEqual(0)
      expect(a.x + a.width).toBeLessThanOrEqual(d.width + 0.01)
      for (const b of d.boxes) {
        if (a !== b && a.y === b.y) expect(Math.abs(a.x - b.x)).toBeGreaterThanOrEqual(a.width)
      }
      if (d.line !== null) {
        if (a.entering === 'yes') expect(a.y).toBeGreaterThan(d.line)
        else expect(a.y + a.height).toBeLessThan(d.line)
      }
    }
    // No stroke runs through a box, or along one from somewhere else.
    const faults: string[] = [] // one assertion at the end: one for each pair takes seconds
    const segments: { from: string; upright: boolean; at: number; a: number; b: number }[] = []
    for (const s of d.strokes) {
      let [x, y] = [0, 0]
      for (const [, c, n1, n2] of s.d.matchAll(/([MHV])(-?[\d.]+)(?: (-?[\d.]+))?/g)) {
        const [px, py] = [x, y]
        if (c === 'M') { x = +n1!; y = +n2!; continue }
        if (c === 'H') x = +n1!
        else y = +n1!
        const upright = c === 'V'
        const [a, b] = upright ? [py, y] : [px, x]
        segments.push({ from: s.ids.join(), upright, at: upright ? x : y, a: Math.min(a, b), b: Math.max(a, b) })
        for (const b of d.boxes) {
          const inside = Math.max(px, x) > b.x + 1 && Math.min(px, x) < b.x + b.width - 1
            && Math.max(py, y) > b.y + 1 && Math.min(py, y) < b.y + b.height - 1
          if (inside) faults.push(`${s.d} runs through ${m.find(p, b.id)!.values.text}`)
        }
      }
    }
    for (const s of segments) for (const t of segments) {
      const along = s.from !== t.from && s.upright === t.upright && Math.abs(s.at - t.at) < 1 && Math.min(s.b, t.b) - Math.max(s.a, t.a) > 1
      if (along) faults.push(`${JSON.stringify(s)} runs along ${JSON.stringify(t)}`)
    }
    expect(faults).toEqual([])
  }

  it('puts what is learned first lower, and prerequisites under the line', () => {
    const p = sampleProject('sample')
    const d = layout(p, LABELS)
    check(p, d)
    expect(d.line).not.toBeNull()
    expect(box(d, id(p, 'Remove the plant')).y).toBeGreaterThan(box(d, id(p, 'Repot the plant')).y)
    expect(box(d, id(p, 'centimeters')).y).toBeGreaterThan(box(d, id(p, 'read a tape measure')).y)
    expect(layout(p).line).toBeNull()
  })

  it('holds for many random hierarchies', () => {
    let seed = 7
    const random = (n: number) => (seed = (seed * 48271) % 2147483647) % n
    for (let run = 0; run < 60; run++) {
      let p = m.blankProject('sample')
      const tasks = Array.from({ length: 1 + random(12) }, (_, i) => m.newItem('task', { text: `Task ${i}` }))
      for (const t of tasks) p = m.addItem(p, t)
      for (let i = random(25); i > 0; i--) {
        for (let n = 1 + random(3); n > 0; n--) p = m.addKsa(p, tasks[random(tasks.length)]!.id, 'S', `do thing number ${i}`)
      }
      for (let i = random(30); i > 0; i--) {
        const same = random(2) ? m.ksas(p) : tasks
        if (same.length) p = h.setNeedsFirst(p, same[random(same.length)]!.id, same[random(same.length)]!.id, true)
      }
      for (const i of h.members(p)) if (random(4)) p = h.decide(p, i.id, (['yes', 'partly', 'no'] as const)[random(3)]!, [])
      check(p, layout(p, LABELS))
      check(p, layout(p))
    }
  })

  it('draws one arrow to a frame for a KSA that every task needs', () => {
    let p = small()
    for (const t of ['B', 'C']) p = m.addKsa(p, id(p, t), 'A', 'count')
    const d = layout(p)
    check(p, d)
    expect(d.frame).not.toBeNull()
    expect(layout(first(p, 'A', 'B')).frame).not.toBeNull() // though B now has it through A
    expect(d.arrows).toHaveLength(2)
  })

  it('stays standing with nothing in it, and with a loop from a damaged file', () => {
    expect(layout(m.blankProject('sample'), LABELS).boxes).toEqual([])
    let p = first(small(), 'A', 'B')
    p = m.link(p, id(p, 'A'), m.NEEDS_FIRST, id(p, 'B'))
    expect(layout(p, LABELS).boxes).toHaveLength(5)
  })

  it('wraps text to the box', () => {
    expect(wrap('Know how to judge resistance by feel')).toEqual(['Know how to judge', 'resistance by feel'])
    expect(wrap('x'.repeat(25))).toHaveLength(2)
  })
})
