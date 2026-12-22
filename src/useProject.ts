import { useCallback, useEffect, useRef, useState } from 'react'
import { describe, parseProject, type Project } from './model'
import { KEY, load, save } from './storage'

/** `undo` offers to take the change back. `quiet` is for notes on progress, which leave an earlier offer standing. */
export type Update = (fn: (p: Project) => Project, how?: { undo?: string; quiet?: boolean }) => void

type State = { project: Project | null; undo?: { label: string; project: Project } }

/** The open project, saved to this browser on every change. */
export function useProject() {
  const [start] = useState(load)
  const [state, setState] = useState<State>({ project: start.project })
  const [problem, setProblem] = useState<string | null>(start.problem ?? null)

  // Saving what another tab just saved would send it back, over anything typed there since.
  const followed = useRef<Project | null>(null)
  useEffect(() => {
    if (state.project && state.project !== followed.current) setProblem(save(state.project))
  }, [state.project])

  // Another tab saved: follow it, or this tab's next save would write over its work.
  useEffect(() => {
    const follow = (e: StorageEvent) => {
      if (e.key !== KEY || !e.newValue) return
      try {
        followed.current = parseProject(e.newValue)
        setState({ project: followed.current })
      } catch {
        // Another version of the app wrote it. Keep what is open here.
      }
    }
    window.addEventListener('storage', follow)
    return () => window.removeEventListener('storage', follow)
  }, [])

  /** Undo is offered only until the next change, so it never takes later work with it. */
  const update = useCallback<Update>((fn, how) => {
    setState((s) => {
      if (!s.project) return s
      const next = fn(s.project)
      if (next === s.project) return s
      if (how?.quiet) return { project: next, ...(s.undo && { undo: { ...s.undo, project: fn(s.undo.project) } }) } // so undoing keeps the note
      if (how?.undo) return { project: next, undo: { label: how.undo, project: s.project } }
      const kept = new Set(next.items.map((i) => i.id))
      const gone = s.project.items.filter((i) => !kept.has(i.id) && describe(i))
      if (!gone[0]) return { project: next }
      const more = gone.length > 1 ? ` and ${gone.length - 1} more` : ''
      return { project: next, undo: { label: `Removed “${describe(gone[0])}”${more}`, project: s.project } }
    })
  }, [])

  return {
    project: state.project,
    problem,
    offer: state.undo,
    update,
    undo: () => setState((s) => (s.undo ? { project: s.undo.project } : s)),
    dismiss: () => setState((s) => ({ project: s.project })),
    open: (project: Project) => setState({ project }),
  }
}
