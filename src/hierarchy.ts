// Which tasks and KSAs must be learned before which, and what entering students already have.
import {
  childrenOf, describe, ENTERING, find, inHierarchy, ksas, link, NEEDS_FIRST, REQUIRED_BY, setValue, single, unlink,
  type Entering, type Item, type Project,
} from './model'

/** What each task and KSA needs learned directly before it, by id. */
export type Needs = Map<string, string[]>

/** Tasks in order, then KSAs. */
export function members(p: Project): Item[] {
  return [...childrenOf(p), ...ksas(p)]
}

/** A KSA comes before every task that has a line needing it. The rest is what the user said. */
export function needs(p: Project): Needs {
  const all = members(p)
  const map: Needs = new Map(all.map((i) => [i.id, []]))
  const taskOf = (id: string) => {
    let line = find(p, id)
    while (line?.parent) line = find(p, line.parent)
    return line?.id
  }
  const add = (id: string | undefined, first: string) => {
    const list = id === undefined ? undefined : map.get(id)
    if (list && map.has(first) && !list.includes(first)) list.push(first)
  }
  for (const item of all) {
    for (const l of item.links) {
      if (l.field === NEEDS_FIRST) add(item.id, l.to)
      if (l.field === REQUIRED_BY) add(taskOf(l.to), item.id)
    }
  }
  return map
}

/** Everything that comes before an item, however far down. */
export function allBefore(map: Needs, id: string): Set<string> {
  const found = new Set<string>()
  const visit = (at: string) => {
    for (const first of map.get(at) ?? []) {
      if (found.has(first)) continue
      found.add(first)
      visit(first)
    }
  }
  visit(id)
  return found
}

/** The same relationships without the ones that others already imply. */
export function direct(map: Needs): Needs {
  const before = new Map([...map.keys()].map((id) => [id, allBefore(map, id)]))
  return new Map(
    [...map].map(([id, firsts]) => [id, firsts.filter((f) => !firsts.some((g) => g !== f && before.get(g)!.has(f)))]),
  )
}

export function setNeedsFirst(p: Project, id: string, first: string, on: boolean): Project {
  if (!on) return unlink(p, id, NEEDS_FIRST, first)
  return id === first || allBefore(needs(p), first).has(id) ? p : link(p, id, NEEDS_FIRST, first)
}

/** The order to decide prerequisites in: from the bottom of the hierarchy up. */
export function bottomUp(p: Project): Item[] {
  const map = needs(p)
  const done = new Set<string>()
  const out: Item[] = []
  const visit = (item: Item) => {
    if (done.has(item.id)) return
    done.add(item.id)
    for (const first of map.get(item.id) ?? []) visit(find(p, first)!)
    out.push(item)
  }
  const all = members(p)
  for (const item of [...all.filter((i) => i.kind === 'ksa'), ...all]) visit(item)
  return out
}

export function enteringOf(item: Item): Entering | undefined {
  const value = item.values[ENTERING]
  return value === 'yes' || value === 'partly' || value === 'no' ? value : undefined
}

/** Records a decision, against the item and the T-Pop answers (`basis`) as they read now. */
export function decide(p: Project, id: string, answer: Entering, basis: string[]): Project {
  const item = find(p, id)
  if (!item || !inHierarchy(item)) return p
  let next = link(unlink(setValue(p, id, ENTERING, answer), id, ENTERING, id), id, ENTERING, id)
  const tpop = single(p, 'tpop')
  // Once for all decisions: a later change to an answer is reviewed once, not for every item.
  if (tpop && !tpop.links.some((l) => l.field === ENTERING)) {
    for (const part of basis) next = link(next, tpop.id, ENTERING, tpop.id, part)
  }
  return next
}

export const nameOf = (item: Item) => (item.values.text?.trim() ? describe(item) : 'No text yet')
