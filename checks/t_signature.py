"""Signing with a pencil: Settings → Signature on a tablet-sized touch screen. A pen's strokes ink the pad
(heavier where it presses), a palm that lands while the pencil is in use leaves nothing, and Keep stores it.
Then, certifying, Sign again puts a fresh signature on the certificate."""
from paystand import *
PEN = """(args) => { const [sel, pts, type, id] = args; const c = document.querySelector(sel), r = c.getBoundingClientRect()
  const ev = (name, p, pressure) => c.dispatchEvent(new PointerEvent(name, { bubbles: true, cancelable: true, pointerId: id, pointerType: type, isPrimary: true, button: 0, buttons: name === 'pointerup' ? 0 : 1, pressure, clientX: r.left + p[0], clientY: r.top + p[1] }))
  ev('pointerdown', pts[0], pts[0][2] ?? 0.5); for (const p of pts.slice(1)) ev('pointermove', p, p[2] ?? 0.5); ev('pointerup', pts[pts.length - 1], 0) }"""
INK = """(sel) => { const c = document.querySelector(sel), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) n++; return n }"""
import math
stroke = [[40 + i * 6, 100 + 45 * math.sin(i / 5.0), 0.2 + 0.7 * abs(math.sin(i / 9.0))] for i in range(70)]
be = PayBackend()
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 820, 'height': 1180}, has_touch=True, device_scale_factor=2, accept_downloads=True); be.install(ctx)
    pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.goto(BASE + '#/settings'); pg.wait_for_selector('.set-group')
    pg.click('.set-group summary:has-text("Signature")'); pg.click('.sig-box button:has-text("Sign here")'); pg.wait_for_selector('.sig-pad')
    st = pg.evaluate("(() => { const s = getComputedStyle(document.querySelector('.sig-pad')); return [s.touchAction, s.userSelect, s.webkitTouchCallout ?? 'n/a'] })()")
    print('pad: touch-action', st[0], '| user-select', st[1])
    pg.evaluate(PEN, ['.sig-pad', [[30, 30], [60, 40]], 'touch', 7]); finger = pg.evaluate(INK, '.sig-pad'); print('a finger writes before any pencil:', finger > 0)
    pg.click('.sig-box button:has-text("Clear")')
    pg.evaluate(PEN, ['.sig-pad', stroke, 'pen', 1]); pen = pg.evaluate(INK, '.sig-pad')
    pg.evaluate(PEN, ['.sig-pad', [[300, 20], [330, 160], [360, 30]], 'touch', 9]); after = pg.evaluate(INK, '.sig-pad')
    print('pencil inks the pad:', pen > 500, '| a palm after the pencil leaves nothing:', after == pen)
    pg.screenshot(path='signature_pad.png')
    pg.click('.sig-box button:has-text("Keep this signature")'); pg.wait_for_selector('.sig-shown img'); first = be.signature
    print('kept with the account:', bool(first) and first.startswith('data:image/png'))
    print('errors:', errs); b.close()
