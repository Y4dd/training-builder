// The project and every change to it, as pure functions. Nothing here knows about React or a course.

export const KINDS = ['performance', 'task', 'step', 'decision', 'ksa', 'tpop', 'overall', 'objective', 'courseTest', 'test', 'practice', 'analysis', 'goal', 'act', 'fuzzy'] as const
export type Kind = (typeof KINDS)[number]
export type KsaType = 'K' | 'S' | 'A'

/** Kinds a project has exactly one of. */
const SINGLE: Kind[] = ['performance', 'tpop', 'overall', 'courseTest', 'analysis', 'goal']

/** `seen` is the source's text when this link was made or last reviewed. `part` names one of its values. */
export type Link = { field: string; to: string; part?: string; seen: string }

/** Sibling order is array order. An item's id never changes; its number is only its position. */
export type Item = { id: string; kind: Kind; parent?: string; values: Record<string, string>; links: Link[] }

export type Project = { version: 1; packId: string; name: string; items: Item[] }

export type OutlineLine = { item: Item; depth: number; number: string; path: string }

export type Review = { item: Item; link: Link; was: string; now: string | null }

export type Move = 'up' | 'down' | 'in' | 'out'

/** The field on a KSA that holds the outline lines needing it. */
export const REQUIRED_BY = 'requiredBy'
/** The field on a task or KSA that holds what must be learned before it. */
export const NEEDS_FIRST = 'needsFirst'
/** Whether entering students already have a task or KSA. Its link is to the item itself, as it read then. */
export const ENTERING = 'entering'
/** Which part of a partly known one still needs training. */
export const ENTERING_NOTE = 'enteringNote'
export type Entering = 'yes' | 'partly' | 'no'
/** The field on an objective that holds the task or KSA it is for. The whole performance has its own kind, `overall`. */
export const OBJECTIVE = 'objectiveFor'
/** The field on a KSA's objective that holds the tasks it will be trained within. */
export const WITHIN = 'within'
/** The field on a test or practice that holds the task or KSA it is for. Only its removal needs review: the objective carries its text. */
export const ABOUT = 'about'
/** The field on a test or practice that holds the objective it was written from. */
export const WRITTEN_FROM = 'objective'
/** The conditions that vary: a list in a test, and in a practice also the link to that list. */
export const VARYING = 'varying'
/** The field on a task's practice that holds the KSAs trained within the task. */
export const TAUGHT = 'taught'
/** The field on a KSA with its own task analysis. Its link is to the KSA itself, as it read then. */
export const OUTLINED = 'outlined'
/** The start of the values that hold the answers about what affects performance: `hps:E:1` is the first question of factor E. As a link's part, all of them. */
export const HPS = 'hps'
/** The field on the analysis that holds the discrepancy its causes and solutions were written for. */
export const CAUSE = 'cause'
/** The field on the goal whose link is to the goal itself, as it read when its performances were listed. */
export const LISTED = 'listed'
/** The sentence a performance becomes. Its link is to the performance itself, as it read then. */
export const SENTENCE = 'sentence'

export function newItem(kind: Kind, values: Record<string, string> = {}, parent?: string): Item {
  return { id: `${kind}_${crypto.randomUUID().slice(0, 8)}`, kind, ...(parent && { parent }), values, links: [] }
}

/** What a project is called until someone names it. */
export const UNTITLED = 'Untitled training'

export function blankProject(packId: string): Project {
  return { version: 1, packId, name: UNTITLED, items: SINGLE.map((kind) => newItem(kind)) }
}

// Reading

/** What the project is called: its own name, or until it has one, the performance. */
export function projectName(p: Project): string {
  const name = p.name.trim()
  return name && name !== UNTITLED ? name : single(p, 'performance')?.values.text?.trim() ?? ''
}

export function find(p: Project, id: string | undefined): Item | undefined {
  return p.items.find((i) => i.id === id)
}

export function isOutline(item: Item): boolean {
  return item.kind === 'task' || item.kind === 'step' || item.kind === 'decision' || item.kind === 'act' || item.kind === 'fuzzy'
}

/** Outline lines under `parent`, or the tasks when there is none. */
export function childrenOf(p: Project, parent?: string): Item[] {
  return p.items.filter((i) => isOutline(i) && i.parent === parent)
}

export function single(p: Project, kind: Kind): Item | undefined {
  return p.items.find((i) => i.kind === kind)
}

export function inHierarchy(item: Item): boolean {
  return item.kind === 'task' || item.kind === 'ksa'
}

/** Above the prerequisite line, which is where anything not decided yet stays. */
export function isTrained(item: Item): boolean {
  return inHierarchy(item) && item.values[ENTERING] !== 'yes'
}

export function objectiveOf(p: Project, targetId: string): Item | undefined {
  return p.items.find((i) => i.links.some((l) => l.field === OBJECTIVE && l.to === targetId))
}

/** The test or practice for a task or KSA. */
export function sheetOf(p: Project, kind: Kind, targetId: string): Item | undefined {
  return p.items.find((i) => i.kind === kind && i.links.some((l) => l.field === ABOUT && l.to === targetId))
}

export type Trained = { how: 'own' | 'within' | undefined; tasks: string[] }

/** Where a KSA is trained. Its test has the last word, and until it says, its objective does. */
export function trainingOf(p: Project, ksaId: string): Trained {
  const test = sheetOf(p, 'test', ksaId)
  const said = test?.values.train ? test : objectiveOf(p, ksaId)
  const how = said?.values.train
  if (how !== 'own' && how !== 'within') return { how: undefined, tasks: [] }
  return { how, tasks: how === 'own' ? [] : said!.links.filter((l) => l.field === WITHIN).map((l) => l.to) }
}

/** The KSAs that will be trained within a task. */
export function taughtIn(p: Project, taskId: string): Item[] {
  return ksas(p).filter((k) => isTrained(k) && trainingOf(p, k.id).tasks.includes(taskId))
}

export function ksas(p: Project): Item[] {
  return p.items.filter((i) => i.kind === 'ksa')
}

const ROMAN = [[10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']] as const

/** 1, a, i, 1, a, i by depth, the way the course's outline form numbers its levels. */
export function mark(index: number, depth: number): string {
  let n = index + 1
  if (depth % 3 === 0) return String(n)
  let out = ''
  if (depth % 3 === 1) {
    for (; n > 0; n = Math.floor((n - 1) / 26)) out = String.fromCharCode(97 + ((n - 1) % 26)) + out
    return out
  }
  for (const [value, letters] of ROMAN) for (; n >= value; n -= value) out += letters
  return out
}

/** The outline in reading order, each line with its number ("ii") and its full path ("3.b.ii"). */
export function outline(p: Project, parent?: string, depth = 0, prefix = ''): OutlineLine[] {
  return childrenOf(p, parent).flatMap((item, i) => {
    const number = mark(i, depth)
    const path = prefix + number
    return [{ item, depth, number, path }, ...outline(p, item.id, depth + 1, `${path}.`)]
  })
}

/** Pasted text as outline lines: how far in each one sits, and its text without a number or bullet. */
export function pastedLines(text: string): { depth: number; text: string }[] {
  const indents: number[] = []
  const rows = text.split(/\r?\n/)
  const capitals = new Set(rows.map((row) => row.match(/^\s*([A-Z]{1,4})\. /)?.[1]))
  /** “I. Smith” starts with an initial, unless the letter or numeral next to it starts a line too. */
  const initial = (row: string) => {
    const c = row.match(/^\s*([A-Z])\. /)?.[1]
    const beside = c && [String.fromCharCode(c.charCodeAt(0) - 1), String.fromCharCode(c.charCodeAt(0) + 1), `${c}I`, `I${c}`]
    return beside && !beside.some((b) => capitals.has(b))
  }
  return rows.flatMap((row) => {
    // Word puts a tab after its markers. "o" and "1.1" need it, since they also start ordinary text.
    const bare = initial(row) ? row.trim() : row.trim().replace(/^(?:(?:[-*•◦▪§·–]|\(?(?:\d{1,3}|[a-z]|[ivx]{1,5})[.)])(?:\s+|$)|(?:o|\d{1,3}(?:\.\d{1,3})+\.?)\t\s*)/i, '')
    if (!bare) return []
    const indent = row.match(/^\s*/)![0].replaceAll('\t', '    ').length
    while (indents.length && indents.at(-1)! >= indent) indents.pop()
    indents.push(indent)
    return [{ depth: indents.length - 1, text: bare }]
  })
}

/** A KSA's text without a leading "know" or "know how to", which its label adds. */
export function bareKsa(text: string): string {
  return text.trim().replace(/^know(\s+how\s+to)?\b\s*/i, '')
}

export function ksaLabel(item: Item): string {
  const text = bareKsa(item.values.text ?? '')
  return item.values.type === 'K' ? `K: Know ${text}` : `${item.values.type}: Know how to ${text}`
}

/** What a dependent item is taken to have read when it links to this one. */
export function describe(item: Item): string {
  if (item.kind === 'ksa') return ksaLabel(item)
  return item.values.text?.trim() || (item.kind === 'objective' ? item.values.performance?.trim() : '') || ''
}

function read(source: Item, part: string | undefined): string {
  // A test that covers every condition has none that vary, whatever was listed before.
  if (part === VARYING && source.values.addressed === 'yes') return ''
  // The note is kept, unseen, when the answer is no longer “partly”.
  if (part === ENTERING_NOTE && source.values[ENTERING] !== 'partly') return ''
  if (part === HPS) return factorCounts(source)
  return part ? (source.values[part] ?? '').trim() : describe(source)
}

/** How many of each factor's questions were answered “no”, as “D 1, E 2”. Empty until one is answered, and “0” when none is “no”. */
export function factorCounts({ values }: Item): string {
  const answers = Object.entries(values).filter(([id, answer]) => id.startsWith(`${HPS}:`) && answer)
  const noes = answers.filter(([, answer]) => answer === 'no').map(([id]) => id.split(':')[1]!).sort()
  return [...new Set(noes)].map((f) => `${f} ${noes.filter((n) => n === f).length}`).join(', ') || (answers.length ? '0' : '')
}

export const sameLink = (a: Omit<Link, 'seen'>, b: Omit<Link, 'seen'>) => a.field === b.field && a.to === b.to && a.part === b.part

export const isAbout = (l: Link) => l.field === OBJECTIVE || l.field === ABOUT

/** Every link whose source has changed or gone since it was last reviewed. Computed, never stored. */
export function reviews(p: Project): Review[] {
  const byId = new Map(p.items.map((i) => [i.id, i]))
  return p.items.flatMap((item) => {
    const about = item.links.find(isAbout)?.to
    const target = byId.get(about ?? '')
    // What was written for something that is no longer trained waits unseen, in case it is again.
    if (target && !isTrained(target)) return []
    if (target?.kind === 'ksa' && item.kind === 'practice' && trainingOf(p, target.id).how !== 'own') return []
    const taught = target?.kind === 'task' && item.kind === 'practice' ? taughtIn(p, target.id) : []
    const added = taught.filter((k) => !item.links.some((l) => l.field === TAUGHT && l.to === k.id))
      .map((k): Review => ({ item, link: { field: TAUGHT, to: k.id, seen: '' }, was: '', now: describe(k) }))
    return item.links.flatMap((link): Review[] => {
      if (about && !target && (!isAbout(link) || link.part)) return []
      if (link.field === ABOUT && target) return []
      if (link.field === OUTLINED && (!isTrained(item) || trainingOf(p, item.id).how !== 'own' || !childrenOf(p, item.id).length)) return []
      // A task nested under another is a step for now, so what it held in the hierarchy waits unseen.
      if (link.field === NEEDS_FIRST && !inHierarchy(item)) return []
      if (link.field === ENTERING && !inHierarchy(item) && item.kind !== 'tpop') return []
      if (link.field === SENTENCE && item.kind !== 'act') return []
      const source = byId.get(link.to)
      const gone = !source || (link.field === NEEDS_FIRST && !inHierarchy(source)) || (link.field === WITHIN && !isTrained(source))
        || (link.field === TAUGHT && !taught.includes(source))
      if (link.field === WITHIN && item.kind === 'test' && !gone) return [] // the KSA's objective already says that the task reads differently
      const now = gone ? null : read(source, link.part)
      return now === link.seen ? [] : [{ item, link, was: link.seen, now }]
    }).concat(added)
  })
}

export function ksasFor(p: Project, lineId: string): Item[] {
  return ksas(p).filter((k) => k.links.some((l) => l.field === REQUIRED_BY && l.to === lineId))
}

// Changing

function change(p: Project, id: string, fn: (item: Item) => Item): Project {
  return { ...p, items: p.items.map((i) => (i.id === id ? fn(i) : i)) }
}

export function setValue(p: Project, id: string, field: string, value: string): Project {
  return change(p, id, (i) => ({ ...i, values: { ...i.values, [field]: value } }))
}

export function setKind(p: Project, id: string, kind: Kind): Project {
  return change(p, id, (i) => ({ ...i, kind }))
}

/** Adds after `after`, or at the end. */
export function addItem(p: Project, item: Item, after?: string): Project {
  const at = p.items.findIndex((i) => i.id === after)
  return { ...p, items: at < 0 ? [...p.items, item] : p.items.toSpliced(at + 1, 0, item) }
}

/** Removes an item and everything under it. Links to them stay, so what used them gets flagged. */
export function removeItem(p: Project, id: string): Project {
  const gone = new Set([id])
  for (let size = 0; size !== gone.size; ) {
    size = gone.size
    for (const i of p.items) if (i.parent && gone.has(i.parent)) gone.add(i.id)
  }
  return { ...p, items: p.items.filter((i) => !gone.has(i.id)) }
}

function reparent(item: Item, parent: string | undefined): Item {
  const { parent: _, ...rest } = item
  if (parent === undefined) return { ...rest, kind: 'task' }
  return { ...rest, parent, kind: item.kind === 'task' ? 'step' : item.kind }
}

/** Moves an outline line. A line at the top level is a task; one moved under another is a step. */
export function moveItem(p: Project, id: string, move: Move): Project {
  const item = find(p, id)
  if (!item) return p
  const siblings = childrenOf(p, item.parent)
  const at = siblings.findIndex((i) => i.id === id)

  if (move === 'up' || move === 'down') {
    const other = siblings[move === 'up' ? at - 1 : at + 1]
    if (!other) return p
    return { ...p, items: p.items.map((i) => (i.id === id ? other : i.id === other.id ? item : i)) }
  }
  const rest = { ...p, items: p.items.filter((i) => i.id !== id) }
  if (move === 'in') {
    const above = siblings[at - 1]
    return above ? addItem(rest, reparent(item, above.id)) : p
  }
  const parent = find(p, item.parent)
  if (parent && !isOutline(parent)) return p // the top of a KSA's own outline, or of the goal's performances
  return parent ? addItem(rest, reparent(item, parent.parent), parent.id) : p
}

export function link(p: Project, from: string, field: string, to: string, part?: string): Project {
  const source = find(p, to)
  if (!source) return p
  const added = { field, to, ...(part && { part }), seen: read(source, part) }
  return change(p, from, (i) =>
    i.links.some((l) => sameLink(l, added)) ? i : { ...i, links: [...i.links, added] },
  )
}

export function unlink(p: Project, from: string, field: string, to: string): Project {
  return change(p, from, (i) => ({ ...i, links: i.links.filter((l) => l.field !== field || l.to !== to) }))
}

/** Accepts a source as it is now. A source that is gone has nothing to accept, so its link goes. */
export function markReviewed(p: Project, { item, link: l, now }: Review): Project {
  const source = find(p, l.to)
  if (!source || now === null) return unlink(p, item.id, l.field, l.to)
  const seen = read(source, l.part)
  return change(p, item.id, (i) => ({
    ...i,
    // One that was only noticed, such as a KSA added to a task, is linked now.
    links: i.links.some((x) => sameLink(x, l)) ? i.links.map((x) => (sameLink(x, l) ? { ...x, seen } : x)) : [...i.links, { ...l, seen }],
  }))
}

/** Gives a line a KSA, using the one already in the project when it is the same. */
export function addKsa(p: Project, lineId: string, type: KsaType, text: string): Project {
  const bare = bareKsa(text)
  if (!bare) return p
  const same = ksas(p).find(
    (k) => k.values.type === type && bareKsa(k.values.text ?? '').toLowerCase() === bare.toLowerCase(),
  )
  if (same) return link(p, same.id, REQUIRED_BY, lineId)
  const item = newItem('ksa', { type, text: bare })
  return link(addItem(p, item), item.id, REQUIRED_BY, lineId)
}

// Files

function bad(why: string): never {
  throw new Error(`This isn't a project file the app can read: ${why}.`)
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Reads a project from JSON text, or throws an Error whose message can be shown as it is. */
export function parseProject(text: string): Project {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    bad('it is not valid JSON')
  }
  if (!isRecord(raw)) bad('it does not hold a project')
  if (typeof raw.version === 'number' && raw.version > 1) {
    throw new Error('This project was saved by a newer version of the app.')
  }
  if (raw.version !== 1 || typeof raw.packId !== 'string' || typeof raw.name !== 'string' || !Array.isArray(raw.items)) {
    bad('its main parts are missing')
  }
  const items: Item[] = raw.items.map((i: unknown) => {
    if (!isRecord(i) || typeof i.id !== 'string' || !KINDS.includes(i.kind as Kind)) bad('an item has no id or kind')
    if (i.parent !== undefined && typeof i.parent !== 'string') bad(`${i.id} has a damaged parent`)
    if (!isRecord(i.values) || Object.values(i.values).some((v) => typeof v !== 'string')) bad(`${i.id} has damaged values`)
    if (!Array.isArray(i.links)) bad(`${i.id} has no links`)
    const links = i.links.map((l: unknown) => {
      if (!isRecord(l) || typeof l.field !== 'string' || typeof l.to !== 'string' || typeof l.seen !== 'string') {
        bad(`${i.id} has a damaged link`)
      }
      if (l.part !== undefined && typeof l.part !== 'string') bad(`${i.id} has a damaged link`)
      return { field: l.field, to: l.to, ...(l.part !== undefined && { part: l.part }), seen: l.seen }
    })
    return {
      id: i.id,
      kind: i.kind as Kind,
      ...(i.parent !== undefined && { parent: i.parent }),
      values: i.values as Record<string, string>,
      links,
    }
  })
  const parents = new Map(items.map((i) => [i.id, i.parent]))
  if (parents.size !== items.length) bad('two items share an id')
  for (const i of items) {
    const seen = new Set<string>()
    for (let at: string | undefined = i.id; at !== undefined; at = parents.get(at)) {
      if (!parents.has(at)) bad(`${i.id} sits under an item that is missing`)
      if (seen.has(at)) bad(`${i.id} sits under itself`)
      seen.add(at)
    }
  }
  // Projects saved before a kind existed gain it here.
  for (const kind of SINGLE) if (!items.some((i) => i.kind === kind)) items.push(newItem(kind))
  return { version: 1, packId: raw.packId, name: raw.name, items }
}
