import { EMBED, EMBED_PROJECT } from './embed'
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { db } from './supabase'
import { useFirm } from './firm'
import type { Project } from './types'
import { remember, remembered } from './remembered'

const kept = (firmId: string) => `cazen.kept.projects.${firmId}`

const KEY = 'cazen.currentProject'

function readSaved(): string | null {
  try { return localStorage.getItem(KEY) } catch { return null }
}
function writeSaved(id: string | null) {
  try { if (id) localStorage.setItem(KEY, id); else localStorage.removeItem(KEY) } catch { /* private mode */ }
}

/** A project hidden here until it is needed (Jacob, 12/3): out of the lists, not out of reach. */
export const isHidden = (p: Project) => (p.hidden_in ?? []).includes('cazen')

interface ProjectState {
  /** The projects listed: every one this person is on that has not been hidden. */
  projects: Project[]
  /** The ones hidden in CAzen, for the list's "show hidden" and nowhere else. */
  hidden: Project[]
  /** Hide a project from CAzen's lists, or bring it back. It is the same for everyone. */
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

  const select = (id: string | null) => {
    setCurrentId(id)
    if (!EMBED) writeSaved(id)
  }

  // The other app's mark is kept as it is: only CAzen's is put on or taken off here.
  const setHidden = useCallback(async (id: string, on: boolean) => {
    const was = all.find((p) => p.id === id)?.hidden_in ?? []
    const next = on ? [...new Set([...was, 'cazen'])] : was.filter((a) => a !== 'cazen')
    const { error } = await db().from('projects').update({ hidden_in: next }).eq('id', id)
    if (error) throw error
    setProjects((ps) => {
      const now = ps.map((p) => (p.id === id ? { ...p, hidden_in: next } : p))
      if (firm) remember(kept(firm.id), now)
      return now
    })
  }, [all, firm])

  const projects = all.filter((p) => !isHidden(p))
  const hidden = all.filter(isHidden)
  // A hidden project that is already open stays open; hiding is about the lists.
  const current = all.find((p) => p.id === currentId) ?? null
  return (
    <ProjectContext.Provider value={{ projects, hidden, setHidden, current, select, reload, loading }}>
      {children}
    </ProjectContext.Provider>
  )
}

export const useProject = () => useContext(ProjectContext)
