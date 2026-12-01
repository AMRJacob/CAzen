import { db } from '../supabase'
import { defaultLayout } from './defaults'
import type { Layout, TemplateKind } from './types'

/**
 * A firm's layouts are kept on the device as they are read, so a document made with no signal is
 * laid out on the firm's own title block, not the built-in one (Jacob, 12/1). A kind the firm has
 * not saved is kept as "none", which is the built-in layout.
 */
const KEPT = (firmId: string, kind: TemplateKind) => `cazen.kept.layout.${firmId}.${kind}`
function keep(firmId: string, kind: TemplateKind, layout: Layout | null) {
  try { localStorage.setItem(KEPT(firmId, kind), JSON.stringify(layout)) } catch { /* full or private */ }
}
function keptLayout(firmId: string, kind: TemplateKind): Layout | undefined {
  try { const v = localStorage.getItem(KEPT(firmId, kind)); return v === null ? undefined : (JSON.parse(v) as Layout | null) ?? defaultLayout(kind) } catch { return undefined }
}

/** A firm's saved layout for a template kind, or the default when none is saved. */
export async function loadLayout(firmId: string, kind: TemplateKind): Promise<Layout> {
  return (await loadLayouts(firmId, [kind]))[kind]
}

export async function loadLayouts(firmId: string, kinds: TemplateKind[]): Promise<Record<string, Layout>> {
  let rows: { kind: string; settings: unknown }[] | null = null
  try {
    const { data, error } = await db().from('doc_templates').select('kind, settings').eq('firm_id', firmId).in('kind', kinds)
    if (!error) rows = data
  } catch { /* no signal */ }
  const out: Record<string, Layout> = {}
  for (const k of kinds) {
    if (rows) {
      const saved = (rows.find((r) => r.kind === k)?.settings as { layout?: Layout } | null)?.layout
      out[k] = saved?.elements ? saved : defaultLayout(k)
      keep(firmId, k, saved?.elements ? saved : null)
    } else {
      out[k] = keptLayout(firmId, k) ?? defaultLayout(k)
    }
  }
  return out
}

/** Every kind of document's layout, and the firm's logo and letterhead, read now and kept on the device. */
export const ALL_KINDS: TemplateKind[] = ['general', 'submittal_cover', 'asi', 'rfi_response', 'pr', 'ccd', 'field_report', 'meeting_notes', 'change_order', 'addendum']

export async function saveLayout(firmId: string, kind: TemplateKind, layout: Layout) {
  const { data: u } = await db().auth.getUser()
  const { error } = await db().from('doc_templates').upsert({
    firm_id: firmId, kind, settings: { layout }, updated_at: new Date().toISOString(), updated_by: u.user?.id,
  })
  if (error) throw error
  keep(firmId, kind, layout)
}
