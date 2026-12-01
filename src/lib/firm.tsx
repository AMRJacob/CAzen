import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { PhoneInput } from '../components/PhoneInput'
import { db } from './supabase'
import { useAuth } from './auth'
import type { Firm, FirmRole } from './types'
import { Logo } from '../components/Logo'
import { remember, remembered } from './remembered'

const KEPT = 'cazen.kept.firms'
interface Kept { firms: Firm[]; roles: Record<string, FirmRole> }

const KEY = 'cazen.currentFirm'
const saved = { get: () => { try { return localStorage.getItem(KEY) } catch { return null } },
                set: (v: string) => { try { localStorage.setItem(KEY, v) } catch { /* ignore */ } } }

interface FirmState {
  firms: Firm[]
  firm: Firm | null
  role: FirmRole | null
  isAdmin: boolean
  select: (id: string) => void
  reload: () => Promise<void>
}

const FirmContext = createContext<FirmState>({
  firms: [], firm: null, role: null, isAdmin: false, select: () => {}, reload: async () => {},
})

/** Loads the signed-in user's firms. With none yet, shows first-run firm setup instead of the app. */
export function FirmProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth()
  const [kept] = useState(() => remembered<Kept>(KEPT))
  const [firms, setFirms] = useState<Firm[]>(kept?.firms ?? [])
  const [roles, setRoles] = useState<Record<string, FirmRole>>(kept?.roles ?? {})
  const [currentId, setCurrentId] = useState<string | null>(saved.get())
  const [loading, setLoading] = useState(!kept?.firms.length)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    try {
      // One firm per CAzen site: joining is automatic for anyone invited after setup.
      await db().rpc('join_firm')
      const [f, m] = await Promise.all([
        db().from('firms').select('*').order('name'),
        db().from('firm_members').select('firm_id, role').eq('user_id', session!.user.id),
      ])
      if (f.error) throw f.error
      const nextRoles = Object.fromEntries((m.data ?? []).map((r) => [r.firm_id, r.role as FirmRole]))
      setFirms(f.data as Firm[])
      // Roles that couldn't be read leave the ones already known standing.
      if (!m.error) setRoles(nextRoles)
      setError(null)
      if (!m.error) remember(KEPT, { firms: f.data, roles: nextRoles } satisfies Kept)
    } catch (e) {
      // With the firm already on the device, a server that can't be reached changes nothing on
      // screen. Only someone with nothing to show is told.
      if (!remembered<Kept>(KEPT)?.firms.length) setError((e as Error)?.message ?? 'Could not reach CAzen.')
    } finally {
      setLoading(false)
    }
  }, [session])

  useEffect(() => { reload() }, [reload])

  const select = (id: string) => { setCurrentId(id); saved.set(id) }
  const firm = firms.find((f) => f.id === currentId) ?? firms[0] ?? null

  // The firm's title blocks — every layout, the logo, the letterhead — read once the firm is known
  // and there is signal, so they are on the device for anything made later with none.
  const warmed = useRef<string | null>(null)
  useEffect(() => {
    const key = firm ? firm.id + (firm.logo_path ?? '') + (firm.letterhead_path ?? '') : null
    if (!firm || warmed.current === key || !navigator.onLine) return
    // Marked done only when it runs: the firm is read twice at start (the device's copy, then the
    // server's), and the second would otherwise cancel the first's timer after marking it done.
    const t = window.setTimeout(() => {
      warmed.current = key
      void import('./templates/store').then(({ loadLayouts, ALL_KINDS }) => loadLayouts(firm.id, ALL_KINDS)).catch(() => {})
      void import('./brand').then(({ loadBrand }) => loadBrand(firm)).catch(() => {})
    }, 3000)
    return () => window.clearTimeout(t)
  }, [firm])
  const role = firm ? roles[firm.id] ?? null : null
  // The firm's own colour, for the titles that are the firm's work (Jacob, 12/1: a punch list's
  // name, a field report's title): --brand, with the app's green when a firm has none.
  useEffect(() => {
    const c = firm?.accent_color
    if (c && /^#[0-9a-f]{3,8}$/i.test(c)) document.documentElement.style.setProperty('--brand', c)
    else document.documentElement.style.removeProperty('--brand')
  }, [firm?.accent_color])

  if (loading) return <div className="signin"><p className="muted">Loading…</p></div>
  if (error) return <div className="signin"><div className="notice error">{error}</div></div>
  if (!firm) return <FirmSetup onCreated={async (f) => { select(f.id); await reload() }} />

  return (
    <FirmContext.Provider value={{ firms, firm, role, isAdmin: role === 'owner' || role === 'admin', select, reload }}>
      {children}
    </FirmContext.Provider>
  )
}

export const useFirm = () => useContext(FirmContext)

function FirmSetup({ onCreated }: { onCreated: (f: Firm) => void }) {
  const { signOut } = useAuth()
  const [f, setF] = useState({ name: '', address: '', city: '', phone: '', website: '' })
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value })

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    const { data, error } = await db().rpc('create_firm', {
      p_name: f.name.trim(),
      p_address_line1: f.address.trim() || null,
      p_city_state_zip: f.city.trim() || null,
      p_phone: f.phone.trim() || null,
      p_website: f.website.trim() || null,
    })
    setBusy(false)
    if (error) setError(error.message)
    else onCreated(data as Firm)
  }

  return (
    <div className="signin">
      <form className="card wide-card" onSubmit={submit}>
        <Logo />
        <h2 className="flush">Set up your firm</h2>
        <p className="muted">You’re the first one here. This sets up CAzen for your firm and appears on every document it produces. Everything can be changed later in Settings, including a full rebrand.</p>
        <label>Firm name<input required value={f.name} onChange={set('name')} placeholder="Studio name, Architects" /></label>
        <label>Street address<input value={f.address} onChange={set('address')} /></label>
        <label>City, state ZIP<input value={f.city} onChange={set('city')} /></label>
        <div className="two">
          <label>Phone<PhoneInput value={f.phone} onChange={set('phone')} /></label>
          <label>Website<input value={f.website} onChange={set('website')} /></label>
        </div>
        <button className="primary" disabled={busy || !f.name.trim()}>{busy ? 'Creating…' : 'Create firm'}</button>
        <button type="button" className="link" onClick={signOut}>Sign out</button>
        {error && <div className="notice error">{error}</div>}
      </form>
    </div>
  )
}
