import { useEffect, useRef, useState } from 'react'
import { useScreen } from '../components/PageGrid'
import { usePersonal } from '../lib/personal'
import { labelOf, moveBefore, resolve, WIDTHS, type CardId, type OvLayout } from '../lib/overviewLayout'
import { BuildLine } from '../components/BuildNote'
import { ProjectPeople } from '../components/ProjectPeople'
import { useFirm } from '../lib/firm'
import { Link } from 'react-router-dom'
import { useProject } from '../lib/project'
import { listContracts, loadContract } from '../lib/payappsDb'
import { figure, type Billed, type Figures, type Application } from '../lib/payapps'
import { listRegister, type RegisterRow } from '../lib/issued'
import { listObservations, listTypes, nameOf, STATUS_LABELS, type Observation, type ObservationType } from '../lib/observations'
import { FORM_LABELS } from '../lib/templates/fields'
import { money, NOTHING } from '../lib/money'
import { usDate } from '../lib/dates'
import type { FormKind } from '../lib/templates/types'
import { listActivities } from '../lib/schedule'
import { benchmarks, type Benchmark } from '../lib/benchmarks'

/**
 * A project's front page.
 *
 * Somewhere to arrive: choosing a project, or closing a notebook, lands here rather than on
 * whichever list happened to be first. It says what the job is, what it is worth, how far along
 * it is, and what was last seen and last issued — each a line that leads to the page it came
 * from. The one thing entered here is people: anyone on the project can add someone to it.
 *
 * Each person arranges the cards for themselves (12/3): right-click (or hold) a card → Arrange
 * cards, then drag to move, size buttons, × to remove, Add a card (src/lib/overviewLayout.ts).
 *
 * Every part is fetched on its own and fails on its own. A job with no contract set up still
 * shows its observations; with no signal it shows what the device holds and leaves the rest out.
 */

/** The order change documents are listed in: the ones that change the contract first. */
const KINDS: FormKind[] = ['change_order', 'ccd', 'pr', 'asi', 'rfi_response', 'addendum', 'field_report', 'meeting_notes']

interface Money_ { figures: Figures; application: Application; count: number }

export default function Overview() {
  const { current } = useProject()
  const { firm } = useFirm()
  const [money_, setMoney] = useState<Money_ | null | 'none'>(null)
  const [observations, setObservations] = useState<Observation[] | null>(null)
  const [types, setTypes] = useState<ObservationType[]>([])
  const [issued, setIssued] = useState<RegisterRow[] | null>(null)
  const [marks, setMarks] = useState<Benchmark[] | null>(null)
  const id = current?.id
  const screen = useScreen()
  const phone = screen === 'phone'
  const [me, setMe] = usePersonal()
  const layout = resolve(me.overview?.[screen])
  const keep = (next: OvLayout | null) => {
    const all = { ...(me.overview ?? {}) }
    if (next) all[screen] = next; else delete all[screen]
    setMe('overview', all)
  }
  const [menu, setMenu] = useState<{ id: CardId; x: number; y: number; at: number } | null>(null)
  const [arranging, setArranging] = useState(false)
  const [adding, setAdding] = useState(false)
  const [dragging, setDragging] = useState<CardId | null>(null)
  const [drop, setDrop] = useState<{ id: CardId; before: boolean; side: boolean } | null>(null)
  const grid = useRef<HTMLDivElement | null>(null)
  const held = useRef(false)
  const holdTimer = useRef<number | null>(null)
  useEffect(() => {
    if (!arranging) return
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setArranging(false) }
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key)
  }, [arranging])

  useEffect(() => {
    if (!id) return
    let gone = false
    setMoney(null); setObservations(null); setIssued(null); setMarks(null)
    ;(async () => {
      const contracts = await listContracts(id)
      if (!contracts.length) return 'none' as const
      const data = await loadContract(contracts[0].id)
      if (!data.applications.length) return 'none' as const
      const history = data.applications.map((a) => ({ billed: data.billed.get(a.id) ?? new Map<string, Billed>(), rounding: a.rounding, moves: a.moves }))
      const i = data.applications.length - 1
      return {
        figures: figure(data.contract, data.lines, data.applications[i], history[i].billed, history.slice(0, i), data.steps),
        application: data.applications[i], count: data.applications.length,
      }
    })().then((m) => { if (!gone) setMoney(m) }).catch(() => { if (!gone) setMoney('none') })
    listObservations(id).then((o) => { if (!gone) setObservations(o) }).catch(() => { if (!gone) setObservations([]) })
    listTypes().then((t) => { if (!gone) setTypes(t) }).catch(() => {})
    listActivities(id).then((a) => { if (!gone) setMarks(benchmarks(a)) }).catch(() => { if (!gone) setMarks([]) })
    listRegister(id).then((r) => { if (!gone) setIssued(r) }).catch(() => { if (!gone) setIssued([]) })
    return () => { gone = true }
  }, [id])

  if (!current) return <div className="card muted">Choose a project first, on the <Link to="/">Projects</Link> page.</div>

  const made = (o: Observation) => Date.parse(o.created_at) || Date.parse(`${o.observed_on}T12:00:00`)
  const lastSeen = (observations ?? []).slice().sort((a, b) => made(b) - made(a)).slice(0, 3)
  const open = (observations ?? []).filter((o) => o.status !== 'closed').length
  // The register comes newest first, so the first of each kind is the last one issued.
  const lastOf = KINDS.map((k) => (issued ?? []).find((r) => r.kind === k)).filter((r): r is RegisterRow => !!r)
  const m = money_ && money_ !== 'none' ? money_ : null
  const g = m?.figures.g702
  const percent = m ? Math.round(m.figures.totals.percent) : null
  // Benchmarks still ahead, and the last one passed so the list says where the job stands.
  const today = new Date().toLocaleDateString('en-CA')
  const ahead = (marks ?? []).filter((b) => (b.to ?? b.day) >= today)
  const passed = (marks ?? []).filter((b) => (b.to ?? b.day) < today)
  const daysTo = (day: string) => Math.round((Date.parse(`${day}T12:00:00`) - Date.parse(`${today}T12:00:00`)) / 86_400_000)

  const cards: Record<CardId, React.ReactNode> = {
    contract: (
      <Link to="/pay" className="ov-card">
          <h2>Contract</h2>
          {money_ === null ? <p className="muted">Looking…</p> : !m || !g ? (
            <p className="muted">No contract or pay application yet.</p>
          ) : (
            <>
              <p className="ov-big">{money(g.contractSum)}</p>
              <dl className="ov-lines">
                <dt>Original</dt><dd>{money(g.originalSum)}</dd>
                <dt>Change orders</dt><dd>{money(g.changeOrders)}</dd>
                <dt>Balance to finish</dt><dd>{money(g.balanceToFinish)}</dd>
              </dl>
            </>
          )}
        </Link>
    ),
    progress: (
      <Link to="/pay" className="ov-card">
          <h2>Progress</h2>
          {money_ === null ? <p className="muted">Looking…</p> : !m || !g || percent === null ? (
            <p className="muted">Nothing billed yet.</p>
          ) : (
            <>
              <p className="ov-big">{percent}%</p>
              <div className="ov-bar" role="img" aria-label={`${percent} percent complete`}><span style={{ width: `${Math.min(100, percent)}%` }} /></div>
              <dl className="ov-lines">
                <dt>Completed and stored</dt><dd>{money(g.completedAndStored)}</dd>
                <dt>As of</dt><dd>Application {m.application.number}, to {usDate(m.application.period_to)}</dd>
              </dl>
            </>
          )}
        </Link>
    ),
    benchmarks: (
      marks && marks.length > 0 && (
          <div className="ov-card ov-wide">
            <h2><Link to="/schedule">Schedule benchmarks</Link><span className="ov-count">{ahead.length} ahead{passed.length ? ` · ${passed.length} passed` : ''}</span></h2>
            <ul className="ov-list ov-marks">
              {[...passed.slice(-1), ...ahead.slice(0, 8)].map((b) => {
                const n = daysTo(b.day)
                const on = b.day <= today && (b.to ?? b.day) >= today
                return (
                  <li key={b.activity.id} className={(b.to ?? b.day) < today ? 'ov-past' : on ? 'ov-now' : ''}>
                    <Link to="/schedule">
                      <span className="ov-when">{usDate(b.day)}{b.to ? <> – {usDate(b.to)}</> : null}</span>
                      <span className="ov-what">{b.activity.name}</span>
                      <span className="ov-state">{on ? 'underway' : n < 0 ? 'passed' : n === 0 ? 'today' : n < 14 ? `in ${n} days` : n < 70 ? `in ${Math.round(n / 7)} weeks` : `in ${Math.round(n / 30.4)} months`}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
            {ahead.length > 8 && <p className="muted small">{ahead.length - 8} more on <Link to="/schedule">the schedule</Link>.</p>}
          </div>
        )
    ),
    observations: (
      <div className="ov-card ov-wide">
          <h2><Link to="/field-notes/observations">Observations</Link>{observations && observations.length > 0 && <span className="ov-count">{open} open of {observations.length}</span>}</h2>
          {observations === null ? <p className="muted">Looking…</p> : !lastSeen.length ? <p className="muted">None recorded.</p> : (
            <ul className="ov-list">
              {lastSeen.map((o) => (
                <li key={o.id}>
                  <Link to="/field-notes/observations">
                    <span className="ov-when">{usDate(o.observed_on)}</span>
                    <span className="ov-what"><span className="mono muted">{nameOf(o, types)}</span> {o.title}</span>
                    <span className="ov-state">{STATUS_LABELS[o.status]}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
    ),
    issued: (
      <div className="ov-card ov-wide">
          <h2><Link to="/ca-logs">Last issued</Link></h2>
          {issued === null ? <p className="muted">Looking…</p> : !lastOf.length ? <p className="muted">Nothing issued yet.</p> : (
            <ul className="ov-list">
              {lastOf.map((r) => (
                <li key={r.id}>
                  <Link to={r.kind === 'field_report' ? '/field-notes/reports' : r.kind === 'meeting_notes' ? '/field-notes/meetings' : '/ca-logs'}>
                    <span className="ov-when">{usDate(r.issued_at.slice(0, 10))}</span>
                    <span className="ov-what"><strong>{FORM_LABELS[r.kind]}{r.number ? ` ${r.number}` : ''}</strong>{r.title ? ` — ${r.title}` : ''}</span>
                    <span className="ov-state">{r.values?.['chg.cost'] && Number(r.values['chg.cost']) ? money(Number(r.values['chg.cost'])) : r.kind === 'pr' && Number(r.values?.['pr.price']) ? money(Number(r.values['pr.price'])) : ''}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
    ),
    people: (
      (current.firm_id ?? firm?.id) && <ProjectPeople projectId={current.id} firmId={(current.firm_id ?? firm?.id)!} />
    ),
  }

  // ---- The person's arrangement (Jacob, 12/3) ----
  const shown = layout.order.filter((id) => !layout.hidden.includes(id))
  function startDrag(e: React.PointerEvent, id: CardId) {
    if (!arranging || e.button !== 0) return
    e.preventDefault()
    const sx = e.clientX, sy = e.clientY
    let moved = false
    let target: { id: CardId; before: boolean; side: boolean } | null = null
    const move = (ev: PointerEvent) => {
      if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 6) return
      moved = true; setDragging(id)
      const el = (document.elementFromPoint(ev.clientX, ev.clientY) as HTMLElement | null)?.closest<HTMLElement>('.ov-slot')
      const over = el?.dataset.card as CardId | undefined
      if (!el || !over || over === id) { target = null; setDrop(null); return }
      const r = el.getBoundingClientRect(), full = r.width > (grid.current?.clientWidth ?? 0) * 0.9
      target = { id: over, before: full ? ev.clientY < r.top + r.height / 2 : ev.clientX < r.left + r.width / 2, side: !full }
      setDrop(target)
    }
    const up = () => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up)
      setDragging(null); setDrop(null)
      if (moved && target) {
        const after = shown[shown.indexOf(target.id) + 1] ?? null
        keep({ ...layout, order: moveBefore(layout.order, id, target.before ? target.id : after) })
      }
    }
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up)
  }
  // A finger held on a card opens its menu, as a right-click does; the card's link is not followed.
  const holdCard = (id: CardId) => ({
    onTouchStart: (e: React.TouchEvent) => {
      if (arranging) return
      held.current = false
      const t = e.touches[0]; const x = t.clientX, y = t.clientY
      if (holdTimer.current) window.clearTimeout(holdTimer.current)
      holdTimer.current = window.setTimeout(() => {
        holdTimer.current = null; held.current = true
        try { navigator.vibrate?.(12) } catch { /* not offered */ }
        setMenu({ id, x, y, at: Date.now() })
      }, 500)
    },
    onTouchMove: () => { if (holdTimer.current) { window.clearTimeout(holdTimer.current); holdTimer.current = null } },
    onTouchEnd: () => { if (holdTimer.current) { window.clearTimeout(holdTimer.current); holdTimer.current = null } },
  })

  return (
    <section className="overview">
      <header className="ov-head">
        <span className="ov-number">{current.number}</span>
        <h1>{current.name}</h1>
        <dl className="ov-facts">
          {current.owner_name && <><dt>Owner</dt><dd>{current.owner_name}</dd></>}
          {current.contractor_name && <><dt>Contractor</dt><dd>{current.contractor_name}</dd></>}
          {current.address && <><dt>Site</dt><dd>{current.address}</dd></>}
        </dl>
      </header>

      {arranging && (
        <div className="ov-arranging" role="toolbar" aria-label="Arrange cards">
          <span className="ov-arranging-say">Drag to move{phone ? '' : ', size with the buttons'}; × to remove.</span>
          <span className="ov-add-wrap">
            <button disabled={!layout.hidden.length} onClick={() => setAdding((v) => !v)}>Add a card{layout.hidden.length ? ` (${layout.hidden.length})` : ''}</button>
            {adding && layout.hidden.length > 0 && (
              <span className="pick-menu obs-menu ov-add" role="menu">
                {layout.hidden.map((h) => (
                  <button key={h} role="menuitem" onClick={() => { keep({ ...layout, hidden: layout.hidden.filter((x) => x !== h), order: moveBefore(layout.order, h, null) }); setAdding(false) }}>{labelOf(h)}</button>
                ))}
              </span>
            )}
          </span>
          <button onClick={() => { keep(null); setAdding(false) }}>Reset</button>
          <button className="primary-lite" onClick={() => { setArranging(false); setAdding(false) }}>Done</button>
        </div>
      )}
      <div className={`ov-grid ov-grid-arranged${arranging ? ' arranging' : ''}`} ref={grid}>
        {shown.map((id) => cards[id] ? (
          <div key={id} className={`ov-slot${dragging === id ? ' ghost' : ''}${drop?.id === id ? (drop.before ? ' drop-before' : ' drop-after') + (drop.side ? ' side' : '') : ''}`} data-card={id}
            style={{ gridColumn: phone ? undefined : `span ${layout.width[id]}` }}
            onContextMenu={(e) => { e.preventDefault(); setMenu({ id, x: e.clientX, y: e.clientY, at: Date.now() }) }}
            onClickCapture={(e) => { if ((e.target as HTMLElement).closest('.ov-tools')) return; if (held.current || arranging) { held.current = false; e.preventDefault(); e.stopPropagation() } }}
            onPointerDown={(e) => startDrag(e, id)}
            {...holdCard(id)}>
            {cards[id]}
            {arranging && (
              <span className="ov-tools" onPointerDown={(e) => e.stopPropagation()}>
                {!phone && WIDTHS.map((x) => (
                  <button key={x.w} className={layout.width[id] === x.w ? 'on' : ''} aria-pressed={layout.width[id] === x.w} title={x.label}
                    onClick={() => keep({ ...layout, width: { ...layout.width, [id]: x.w } })}>{x.short}</button>
                ))}
                <button className="ov-remove" aria-label={`Remove ${labelOf(id)}`} title="Remove this card (Add a card brings it back)"
                  onClick={() => keep({ ...layout, hidden: [...layout.hidden, id] })}>×</button>
              </span>
            )}
          </div>
        ) : null)}
      </div>
      {menu && (
        <div className="pick-menu-shade" onClick={() => { if (Date.now() - menu.at > 450) setMenu(null) }} onContextMenu={(e) => { e.preventDefault(); setMenu(null) }}>
          <div className="pick-menu obs-menu ov-menu" role="menu" onClick={(e) => e.stopPropagation()}
            style={{ left: Math.max(8, Math.min(menu.x, window.innerWidth - 240)), top: Math.max(8, Math.min(menu.y, window.innerHeight - 80)) }}>
            <button role="menuitem" onClick={() => { setArranging(true); setMenu(null) }}>Arrange cards</button>
          </div>
        </div>
      )}
      <p className="muted small ov-foot">Contract and progress are from the latest pay application; benchmarks are from the construction schedule; {NOTHING} means there is no figure.</p>
      <BuildLine />
    </section>
  )
}
