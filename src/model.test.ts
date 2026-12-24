import { describe as group, expect, it } from 'vitest'
import * as m from './model'
import { sampleProject } from './sample'

const line = (p: m.Project, text: string) => p.items.find((i) => i.values.text === text)!
const paths = (p: m.Project) => m.outline(p).map((l) => `${l.path} ${l.item.values.text}`)

function small() {
  let p = m.blankProject('sample')
  const a = m.newItem('task', { text: 'A' })
  const b = m.newItem('task', { text: 'B' })
  const a1 = m.newItem('step', { text: 'A1' }, a.id)
  const a2 = m.newItem('step', { text: 'A2' }, a.id)
  for (const i of [a, b, a1, a2]) p = m.addItem(p, i)
  return { p, a, b, a1, a2 }
}

group('outline', () => {
  it('numbers levels 1, a, i and starts again', () => {
    expect([0, 1, 2, 3].map((d) => m.mark(3, d))).toEqual(['4', 'd', 'iv', '4'])
    expect(m.mark(26, 1)).toBe('aa')
    expect(m.mark(18, 2)).toBe('xix')
  })

  it('moves lines and keeps their ids', () => {
    const { p, b, a2 } = small()
    expect(paths(p)).toEqual(['1 A', '1.a A1', '1.b A2', '2 B'])
    expect(paths(m.moveItem(p, a2.id, 'up'))).toEqual(['1 A', '1.a A2', '1.b A1', '2 B'])
    const nested = m.moveItem(p, a2.id, 'in')
    expect(paths(nested)).toEqual(['1 A', '1.a A1', '1.a.i A2', '2 B'])
    const out = m.moveItem(p, a2.id, 'out')
    expect(paths(out)).toEqual(['1 A', '1.a A1', '2 A2', '3 B'])
    expect(m.find(out, a2.id)!.kind).toBe('task')
    const under = m.moveItem(p, b.id, 'in')
    expect(paths(under)).toEqual(['1 A', '1.a A1', '1.b A2', '1.c B'])
    expect(m.find(under, b.id)!.kind).toBe('step')
  })

  it('leaves the outline alone when a line cannot move', () => {
    const { p, a, a1, b } = small()
    expect(m.moveItem(p, a.id, 'up')).toBe(p)
    expect(m.moveItem(p, a.id, 'out')).toBe(p)
    expect(m.moveItem(p, a1.id, 'in')).toBe(p)
    expect(m.moveItem(p, b.id, 'down')).toBe(p)
  })

  it('adds a line right after another', () => {
    const { p, a, a1 } = small()
    expect(paths(m.addItem(p, m.newItem('step', { text: 'new' }, a.id), a1.id))).toEqual([
      '1 A', '1.a A1', '1.b new', '1.c A2', '2 B',
    ])
  })
})

group('KSAs', () => {
  it('reuses the same KSA instead of listing it twice', () => {
    const { p, a1, a2 } = small()
    const once = m.addKsa(p, a1.id, 'A', 'count')
    const twice = m.addKsa(once, a2.id, 'A', 'Know how to Count ')
    expect(m.ksas(twice)).toHaveLength(1)
    expect(m.ksasFor(twice, a2.id)).toEqual(m.ksas(twice))
    expect(m.ksas(m.addKsa(twice, a2.id, 'K', 'count'))).toHaveLength(2)
    expect(m.addKsa(p, a1.id, 'K', ' know ')).toBe(p)
  })

  it('labels a KSA once, however it was typed', () => {
    const label = (type: string, text: string) => m.ksaLabel(m.newItem('ksa', { type, text }))
    expect(label('K', 'tool names')).toBe('K: Know tool names')
    expect(label('A', 'know how to count')).toBe('A: Know how to count')
    expect(label('K', 'knowledge areas')).toBe('K: Know knowledge areas')
  })
})

group('needs review', () => {
  const setup = () => {
    const { p, a, a1 } = small()
    return { p: m.addKsa(p, a1.id, 'A', 'count'), a, a1 }
  }

  it('flags a dependent when its source changes, and clears when the change is undone', () => {
    const { p, a1 } = setup()
    expect(m.reviews(p)).toEqual([])
    const changed = m.setValue(p, a1.id, 'text', 'A1 reworded')
    expect(m.reviews(changed)).toMatchObject([{ was: 'A1', now: 'A1 reworded' }])
    expect(m.ksas(changed)).toEqual(m.ksas(p)) // the dependent itself is never rewritten
    expect(m.reviews(m.setValue(changed, a1.id, 'text', 'A1'))).toEqual([])
  })

  it('clears when marked reviewed, and flags the next change', () => {
    const { p, a1 } = setup()
    const changed = m.setValue(p, a1.id, 'text', 'B')
    const done = m.markReviewed(changed, m.reviews(changed)[0]!)
    expect(m.reviews(done)).toEqual([])
    expect(m.reviews(m.setValue(done, a1.id, 'text', 'C'))).toMatchObject([{ was: 'B', now: 'C' }])
  })

  it('does not flag moving or unrelated edits', () => {
    const { p, a, a1 } = setup()
    expect(m.reviews(m.moveItem(p, a1.id, 'down'))).toEqual([])
    expect(m.reviews(m.moveItem(p, a1.id, 'out'))).toEqual([])
    expect(m.reviews(m.setValue(p, a.id, 'text', 'other'))).toEqual([])
  })

  it('keeps and flags what depended on a removed line, including one inside it', () => {
    const { p, a } = setup()
    const gone = m.removeItem(p, a.id)
    expect(paths(gone)).toEqual(['1 B'])
    expect(m.ksas(gone)).toHaveLength(1)
    expect(m.reviews(gone)).toMatchObject([{ was: 'A1', now: null }])
    expect(m.reviews(m.markReviewed(gone, m.reviews(gone)[0]!))).toEqual([])
  })
})

group('project files', () => {
  it('come back exactly as they were', () => {
    const p = sampleProject('sample')
    expect(m.parseProject(JSON.stringify(p))).toEqual(p)
    expect(m.reviews(p)).toEqual([])
    expect(line(p, 'Check the roots').kind).toBe('task')
  })

  it.each([
    ['not json', '{', /not valid JSON/],
    ['another shape', '[]', /does not hold a project/],
    ['a newer version', '{"version":2}', /newer version/],
    ['no items', '{"version":1,"packId":"x","name":"x"}', /main parts/],
  ])('refuses %s', (_, text, message) => expect(() => m.parseProject(text)).toThrow(message))

  it('refuses damaged items', () => {
    const file = (...items: unknown[]) => JSON.stringify({ version: 1, packId: 'x', name: 'x', items })
    const item = (over: object) => ({ id: 'a', kind: 'step', values: {}, links: [], ...over })
    expect(() => m.parseProject(file(item({ kind: 'other' })))).toThrow(/id or kind/)
    expect(() => m.parseProject(file(item({ values: { text: 1 } })))).toThrow(/values/)
    expect(() => m.parseProject(file(item({ links: [{}] })))).toThrow(/link/)
    expect(() => m.parseProject(file(item({}), item({})))).toThrow(/share an id/)
    expect(() => m.parseProject(file(item({ parent: 'b' })))).toThrow(/missing/)
    expect(() => m.parseProject(file(item({ parent: 'b' }), item({ id: 'b', parent: 'a' })))).toThrow(/under itself/)
  })
})

it('keeps an initial at the start of a pasted line, but not a list’s letters', () => {
  const texts = (text: string) => m.pastedLines(text).map((l) => l.text)
  expect(texts('Greet the lead\nI. Smith signs the form')).toEqual(['Greet the lead', 'I. Smith signs the form'])
  expect(texts('A. Rinse\nB. Dry')).toEqual(['Rinse', 'Dry'])
  expect(texts('I. Rinse\nII. Dry\nIII. Fold\nIV. Stack\nV. Store')).toEqual(['Rinse', 'Dry', 'Fold', 'Stack', 'Store'])
  expect(texts('a. Rinse\nI.\tDry')).toEqual(['Rinse', 'Dry'])
})
