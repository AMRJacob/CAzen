import { useEffect, useState } from 'react'
import { db } from '../lib/supabase'
import { EMBED, EMBED_PROJECT } from '../lib/embed'
import { message } from '../lib/errors'
import type { Person } from '../lib/people'
import type { SiteVisit } from '../lib/visits'

/**
 * What the meeting-notes book gains when it is shown inside archMGMT (src/lib/embed.ts). archMGMT's
 * tables — tasks, phases, people — are in this same database, so these read and write them
 * directly; archMGMT hears of a new task the way it hears of any other. None of this is drawn in
 * CAzen itself.
 */

interface ArchTask { id: string; title: string; kind: string; is_milestone: boolean; due_date: string | null; phase_id: string | null }

/** The page the book is open at, for a task made from it to say where it came from. */
let openPage: Pick<SiteVisit, 'id' | 'title' | 'visited_on'> | null = null
export function archPage(p: Pick<SiteVisit, 'id' | 'title' | 'visited_on'> | null) { if (EMBED) openPage = p }

/** The project's tasks a page can be about: milestones first (a meeting usually is one), then by date. */
async function linkable(): Promise<ArchTask[]> {
  const { data, error } = await db().from('tasks').select('id, title, kind, is_milestone, due_date, phase_id')
    .eq('project_id', EMBED_PROJECT!).neq('kind', 'item')
  if (error) throw error
  return ((data ?? []) as ArchTask[]).sort((a, b) =>
    Number(b.is_milestone) - Number(a.is_milestone) || (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999') || a.title.localeCompare(b.title))
}

const shortDate = (d: string | null) => (d ? `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}` : '')

/**
 * In the page's heading: the milestone or task this meeting is for. Kept on the page
 * (site_visits.task_id), which is how archMGMT's Overview and Schedule find a milestone's notes.
 */
export function ArchLink({ pageId }: { pageId: string }) {
  const [tasks, setTasks] = useState<ArchTask[] | null>(null)
  const [value, setValue] = useState<string>('')
  const [trouble, setTrouble] = useState<string | null>(null)
  useEffect(() => {
    if (!EMBED) return
    let live = true
    linkable().then((t) => { if (live) setTasks(t) }).catch(() => { if (live) setTasks([]) })
    db().from('site_visits').select('task_id').eq('id', pageId).maybeSingle()
      .then(({ data }) => { if (live) setValue(((data as { task_id?: string | null } | null)?.task_id) ?? '') })
    return () => { live = false }
  }, [pageId])
  if (!EMBED || !tasks) return null
  const save = async (id: string) => {
    const before = value
    setValue(id); setTrouble(null)
    const { error } = await db().from('site_visits').update({ task_id: id || null }).eq('id', pageId)
    if (error) { setValue(before); setTrouble(message(error)) }
  }
  const label = (t: ArchTask) => `${t.is_milestone ? '◆ ' : ''}${t.title}${t.due_date ? ` · ${shortDate(t.due_date)}` : ''}`
  return (
    <div className="nb-head-fields arch-link">
      <label>
        <span className="arch-link-label">For</span>
        <select value={value} onChange={(e) => void save(e.target.value)} aria-label="The milestone or task this meeting is for">
          <option value="">No milestone or task</option>
          {tasks.some((t) => t.is_milestone) && <optgroup label="Milestones">{tasks.filter((t) => t.is_milestone).map((t) => <option key={t.id} value={t.id}>{label(t)}</option>)}</optgroup>}
          <optgroup label="Tasks and sheets">{tasks.filter((t) => !t.is_milestone).map((t) => <option key={t.id} value={t.id}>{label(t)}</option>)}</optgroup>
        </select>
      </label>
      {trouble && <span className="error small">{trouble}</span>}
    </div>
  )
}

/**
 * The project's Team in archMGMT (or, with no team chosen, the firm's active staff), as people the
 * attendee picker can offer. They are offered, not added to the project's own list until picked.
 */
export async function archTeam(projectId: string, company: string | null): Promise<Person[]> {
  if (!EMBED) return []
  const [{ data: proj }, { data: people }] = await Promise.all([
    db().from('projects').select('team').eq('id', projectId).maybeSingle(),
    db().from('people').select('id, name, email, kind, company, active').eq('active', true),
  ])
  const team = ((proj as { team?: string[] } | null)?.team) ?? []
  const all = (people ?? []) as { id: string; name: string; email: string | null; kind: string; company: string | null }[]
  const chosen = team.length ? all.filter((p) => team.includes(p.id)) : all.filter((p) => p.kind === 'staff')
  return chosen
    .filter((p) => p.name && !/@example\.com$/i.test(p.email ?? ''))
    .map((p) => ({ id: `team-${p.id}`, project_id: projectId, name: p.name, company: p.company ?? (p.kind === 'staff' ? company : null), phone: null, email: p.email }))
    .sort((a, b) => a.name.localeCompare(b.name))
}

/**
 * Make a checklist item a task in the project. It goes in the phase under way today (else the
 * next, else the first), as archMGMT's own action items did.
 */
export async function makeArchTask(text: string): Promise<string> {
  const today = new Date().toISOString().slice(0, 10)
  const [{ data: phases }, { count }] = await Promise.all([
    db().from('phases').select('id, start_date, end_date').eq('project_id', EMBED_PROJECT!).order('start_date'),
    db().from('tasks').select('id', { count: 'exact', head: true }).eq('project_id', EMBED_PROJECT!),
  ])
  const ph = (phases ?? []) as { id: string; start_date: string; end_date: string }[]
  const phase = ph.find((p) => p.start_date <= today && today <= p.end_date) ?? ph.find((p) => p.end_date >= today) ?? ph[0]
  const id = crypto.randomUUID()
  const from = openPage ? `From meeting: ${openPage.title || 'meeting'} (${openPage.visited_on})` : 'From meeting notes'
  const { error } = await db().from('tasks').insert({
    id, project_id: EMBED_PROJECT, phase_id: phase?.id ?? null, parent_id: null, kind: 'task', title: text.trim(),
    status: 'todo', effort: 1, is_milestone: false, client_visible: false, assignee_ids: [], sort_order: count ?? 0, notes: from,
  })
  if (error) throw error
  return id
}

/** Beside a checklist item: make it a task, or say that it is one. */
export function MakeTask({ text, task, onMade }: { text: string; task?: string; onMade: (id: string) => void }) {
  const [busy, setBusy] = useState(false)
  const [trouble, setTrouble] = useState<string | null>(null)
  if (!EMBED || !text.trim()) return null
  if (task) return <span className="arch-task made" title="This is a task in the project now">✓ Task</span>
  return (
    <button type="button" className="link arch-task" disabled={busy} title={trouble ?? 'Add it to the project as a task'}
      onClick={async () => {
        setBusy(true); setTrouble(null)
        try { onMade(await makeArchTask(text)) } catch (e) { setTrouble(message(e)) } finally { setBusy(false) }
      }}>{busy ? '…' : trouble ? 'Try again' : 'Make task'}</button>
  )
}
