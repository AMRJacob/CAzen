"""The user manual's pictures, taken from the build that is about to go live.

Each Help topic's steps are run as a tour over a made-up project (help_demo.py), with the tour's
card left out and an arrow in its place, and each step that points at something is photographed.
A step whose target can't be found is listed: that is a topic that has fallen behind the app.

    ./serve.sh                                   # the stand-in build on :4173
    python3 help_shots.py                        # pictures into help_shots_out/
    python3 help_shots.py --out ../dist/help     # into the build that is being published
    python3 help_shots.py --strict               # exit 1 if any target is missing (CI)
    python3 help_shots.py --only markup          # one topic

Nothing here reads or writes the real database."""
import os, shutil, sys
from help_demo import *

HERE = os.path.dirname(os.path.abspath(__file__))
args = sys.argv[1:]
out = os.path.abspath(args[args.index('--out') + 1]) if '--out' in args else os.path.join(HERE, 'help_shots_out')
only = args[args.index('--only') + 1] if '--only' in args else None
strict = '--strict' in args
os.makedirs(out, exist_ok=True)

# The made-up PDFs a step can put into a file input, served beside the stand-in build.
demo = os.path.join(HERE, 'dist', 'help-demo')
os.makedirs(demo, exist_ok=True)
for f in ('change_doc.pdf', 'g703.pdf', 'spec.pdf'):
    shutil.copy(os.path.join(HERE, f), demo)

missing, taken = [], 0
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    ctx = b.new_context(viewport={'width': 1440, 'height': 900}, device_scale_factor=1)
    install_demo(ctx)
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('dialog', lambda d: d.dismiss())
    open_demo(pg)
    topics = pg.evaluate('window.__cazenHelp.topics')
    for t in topics:
        if only and t['id'] != only: continue
        # Each topic starts from the project's Overview with nothing open.
        pg.goto(BASE + '#/project'); pg.reload(); pg.wait_for_selector('.overview'); pg.wait_for_timeout(400)
        for i, s in enumerate(t['steps']):
            ok = pg.evaluate('([id, i]) => window.__cazenHelp.step(id, i)', [t['id'], i])
            if s.get('target') and not ok:
                missing.append(f"{t['id']} step {i + 1}: {s['target']}")
                continue
            if s.get('target') and not s.get('noShot'):
                pg.wait_for_timeout(350)
                pg.screenshot(path=os.path.join(out, f"{t['id']}-{i + 1}.png"))
                taken += 1
        pg.evaluate('window.__cazenHelp.end()')
    b.close()

print(f'{taken} pictures in {out}')
if missing:
    print(f'{len(missing)} targets not found — these topics no longer match the app:')
    for m in missing: print('  ', m)
if errs: print('page errors:', errs[:5])
sys.exit(1 if strict and missing else 0)
