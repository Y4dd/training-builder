import { projectName, parseProject, type Project } from './model'

export const KEY = 'training-builder:project'
export const BROKEN_KEY = `${KEY}:broken`
const PLACE_KEY = 'training-builder:place'

/** The saved project. Damaged data is set aside, not overwritten, and `problem` says so. */
export function load(): { project: Project | null; problem?: string } {
  try {
    const text = localStorage.getItem(KEY)
    if (text === null) return { project: null }
    try {
      return { project: parseProject(text) }
    } catch (error) {
      localStorage.setItem(BROKEN_KEY, text)
      return { project: null, problem: `${(error as Error).message} A copy was kept in this browser under “${BROKEN_KEY}”.` }
    }
  } catch {
    return { project: null, problem: 'This browser is blocking storage, so work here will not be kept. Export the project before you close the page.' }
  }
}

/** Saves, and returns what went wrong if it could not. */
export function save(project: Project): string | null {
  try {
    localStorage.setItem(KEY, JSON.stringify(project))
    return null
  } catch {
    return 'Your latest changes are not saved in this browser. Export the project to keep them.'
  }
}

/** The page last open in this browser. Losing it only means starting at the first page, so failures are ignored. */
export function lastPlace(): string {
  try {
    return localStorage.getItem(PLACE_KEY) ?? ''
  } catch {
    return ''
  }
}

export function keepPlace(href: string) {
  try {
    localStorage.setItem(PLACE_KEY, href)
  } catch {
    // Nothing to do.
  }
}

export function exportFile(project: Project): { name: string; text: string } {
  const slug = projectName(project).slice(0, 80).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '')
  return { name: `${slug || 'training'}.json`, text: JSON.stringify(project, null, 2) }
}
