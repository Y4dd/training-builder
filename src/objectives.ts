// The objective for each task and KSA that will be trained. The one for the whole performance is an ordinary form.
import { allBefore, needs } from './hierarchy'
import {
  addItem, bareKsa, childrenOf, ENTERING_NOTE, find, isTrained, ksas, link, newItem, OBJECTIVE, objectiveOf, setValue, unlink, WITHIN, type Item, type Project,
} from './model'
import type { Section } from './pack'

export type ObjectiveSection = Extract<Section, { type: 'objectives' }>
export type Training = 'unsure' | 'own' | 'within'

/** What needs an objective: everything above the prerequisite line. */
export function targets(p: Project, of: ObjectiveSection['of']): Item[] {
  return (of === 'task' ? childrenOf(p) : ksas(p)).filter(isTrained)
}

export { objectiveOf }

/** Objectives whose task or KSA was removed. */
export function strays(p: Project, of: ObjectiveSection['of']): Item[] {
  return p.items.filter((i) => i.kind === 'objective' && i.values.of === of && i.links.some((l) => l.field === OBJECTIVE && !find(p, l.to)))
}

/** The performance starts as the task or KSA reads, without "know" or "know how to", until something is written. */
export function objectiveValues(p: Project, target: Item): Record<string, string> {
  const text = bareKsa(target.values.text ?? '')
  return objectiveOf(p, target.id)?.values ?? { performance: text.charAt(0).toUpperCase() + text.slice(1) }
}

/** Changes the objective for a task or KSA, writing it first if there is none yet. */
function change(p: Project, targetId: string, fn: (p: Project, id: string) => Project): Project {
  const target = find(p, targetId)
  if (!target) return p
  const noted = (q: Project, id: string) => fn(link(q, id, OBJECTIVE, targetId, ENTERING_NOTE), id) // shown above the fields, so read while writing
  const there = objectiveOf(p, targetId)
  if (there) return noted(p, there.id)
  const item = newItem('objective', { of: target.kind, ...objectiveValues(p, target) })
  return noted(link(addItem(p, item), item.id, OBJECTIVE, targetId), item.id)
}

export function writeObjective(p: Project, targetId: string, field: string, value: string): Project {
  return change(p, targetId, (q, id) => setValue(q, id, field, value))
}

export function tasksWithin(p: Project, targetId: string): string[] {
  return objectiveOf(p, targetId)?.links.filter((l) => l.field === WITHIN).map((l) => l.to) ?? []
}

/** How a KSA will be trained. Only "within" keeps its tasks. */
export function setTraining(p: Project, targetId: string, train: Training): Project {
  const next = writeObjective(p, targetId, 'train', train)
  return train === 'within' ? next : tasksWithin(next, targetId).reduce((q, task) => setWithin(q, targetId, task, false), next)
}

export function setWithin(p: Project, targetId: string, task: string, on: boolean): Project {
  return change(p, targetId, (q, id) => (on ? link(q, id, WITHIN, task) : unlink(q, id, WITHIN, task)))
}

/** Tasks that need a KSA, directly or through something else. */
export function tasksNeeding(p: Project, ksaId: string): Item[] {
  const map = needs(p)
  return targets(p, 'task').filter((t) => allBefore(map, t.id).has(ksaId))
}

/** The fields of one objective that are still blank. */
export function gapsIn(p: Project, section: ObjectiveSection, target: Item): string[] {
  const values = objectiveValues(p, target)
  const gaps = section.fields.filter((f) => !values[f.id]?.trim()).map((f) => f.id)
  if (!section.training) return gaps
  if (!values.train) return [...gaps, 'train']
  return values.train === 'within' && !tasksWithin(p, target.id).length ? [...gaps, 'within'] : gaps
}
