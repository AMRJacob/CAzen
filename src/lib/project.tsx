import { EMBED, EMBED_PROJECT } from './embed'
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { db } from './supabase'
import { useFirm } from './firm'
import { useAuth } from './auth'
import type { Project } from './types'
import { remember, remembered } from './remembered'

const kept = (firmId: string) => `cazen.kept.projects.${firmId}`
const keptHidden = (userId: string) => `cazen.kept.hidden.${userId}`

const KEY = 'cazen.currentProject'

function readSaved(): string | null {
  try { return localStorage.getItem(KEY) } catch { return null }
}
function writeSaved(id: string | null) {
  try { if (id) localStorage.setItem(KEY, id); else localStorage.removeItem(KEY) } catch { /* private mode */ }
}

/*
 * A project hidden here until it is needed (Jacob, 12/3): out of the lists, not out of reach.
 * Each person's own (Jacob, 12/16): rows in `hidden_projects` for this person and app 'cazen'
 * (migration 0066). projects.hidden_in is no longer read.
 */

interface ProjectState {
  /** The projects listed: every one this person is on that has not been hidden. */
  projects: Project[]
  /** The ones this person has hidden in CAzen, for the list's "show hidden" and nowhere else. */
  hidden: Project[]
  /** Hide a project from this person's CAzen lists, or bring it back. No one else's list changes. */
  setHidden: (id: string, on: boolean) => Promise<void>
  current: Project | null
  select: (id: string | null) => void
  reload: () => Promise<void>
  loading: boolean
}

const ProjectContext = createContext<ProjectState>({
  projects: [], hidden: [], setHidden: async () => {}, current: null, select: () => {}, reload: async () => {}, loading: true,
})

export function ProjectProvider({ children }: { children: ReactNode }) {
  const { firm } = useFirm()
  const { session } = useAuth()
  const userId = session?.user.id ?? null
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(() => new Set(userId ? remembered<string[]>(keptHidden(userId)) ?? [] : []))
  const [all, setProjects] = useState<Project[]>(() => (firm ? remembered<Project[]>(kept(firm.id)) ?? [] : []))
  // Framed in archMGMT, the project is the one the frame was opened for, and choosing it changes
  // nothing about which project this person has open in CAzen itself (src/lib/embed.ts).
  const [currentId, setCurrentId] = useState<string | null>(EMBED ? EMBED_PROJECT : readSaved())
  const [loading, setLoading] = useState(() => !(firm && remembered<Project[]>(kept(firm.id))))

  const reload = useCallback(async () => {
    if (!firm) return
    try {
      const { data, error } = await db().from('projects').select('*').eq('firm_id', firm.id).order('number', { ascending: false })
      if (!error && data) {
        setProjects(data as Project[])
        remember(kept(firm.id), data)
      }
    } catch { /* no signal: the list already on screen is the list */ }
    setLoading(false)
  }, [firm])

  useEffect(() => { reload() }, [reload])

  useEffect(() => {
    if (!userId) return
    setHiddenIds(new Set(remembered<string[]>(keptHidden(userId)) ?? []))
    db().from('hidden_projects').select('project_id').eq('user_id', userId).eq('app', 'cazen')
      .then(({ data, error }) => {
        if (error || !data) return
        const ids = (data as { project_id: string }[]).map((r) => r.project_id)
        setHiddenIds(new Set(ids)); remember(keptHidden(userId), ids)
      }, () => { /* no signal: the remembered set stands */ })
  }, [userId])

  const select = (id: string | null) => {
    setCurrentId(id)
    if (!EMBED) writeSaved(id)
  }

  const setHidden = useCallback(async (id: string, on: boolean) => {
    if (!userId) return
    const q = db().from('hidden_projects')
    const { error } = on
      ? await q.upsert({ user_id: userId, project_id: id, app: 'cazen' }, { onConflict: 'user_id,project_id,app', ignoreDuplicates: true })
      : await q.delete().eq('user_id', userId).eq('project_id', id).eq('app', 'cazen')
    if (error) throw error
    setHiddenIds((was) => {
      const next = new Set(was)
      if (on) next.add(id); else next.delete(id)
      remember(keptHidden(userId), [...next])
      return next
    })
  }, [userId])

  const projects = all.filter((p) => !hiddenIds.has(p.id))
  const hidden = all.filter((p) => hiddenIds.has(p.id))
  // A hidden project that is already open stays open; hiding is about the lists.
  const current = all.find((p) => p.id === currentId) ?? null
  return (
    <ProjectContext.Provider value={{ projects, hidden, setHidden, current, select, reload, loading }}>
      {children}
    </ProjectContext.Provider>
  )
}

export const useProject = () => useContext(ProjectContext)
