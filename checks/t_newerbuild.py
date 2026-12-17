"""The "newer version is live" bar (12/17: Jacob wasn't seeing it): a version.json other than this build's brings it up,
on opening, on coming back to the app, and again after a later release even when an earlier one was passed over."""
from common import *
import json
cur=json.load(open('dist/version.json'))
live={'v':cur}
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); ctx=b.new_context(viewport={'width':1300,'height':900}); install(ctx,{}); signed_in(ctx)
    ctx.route(re.compile(r'.*/version\.json.*'), lambda r: r.fulfill(status=200,content_type='application/json',body=json.dumps(live['v'])))
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.wait_for_timeout(6000)
    print('same build live: no bar', pg.locator('.newer-build').count()==0)
    live['v']={'sha':'abc1234','at':'2099-01-01T00:00:00Z'}
    pg.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); pg.wait_for_timeout(800)
    print('newer live, back to the app: bar', pg.locator('.newer-build').count()==1, pg.locator('.newer-build').inner_text().replace('\n',' ') if pg.locator('.newer-build').count() else '')
    pg.locator('.newer-build button:has-text("Not now")').click(); pg.wait_for_timeout(200)
    live['v']={'sha':'def5678','at':'2099-02-01T00:00:00Z'}
    pg.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); pg.wait_for_timeout(800)
    print('a later release after Not now: bar again', pg.locator('.newer-build').count()==1)
    live['v']={'sha':'def5678','at':'2099-02-01T00:00:00Z'}; pg.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); pg.wait_for_timeout(800)
    print('the same release again: shown once, not stacked', pg.locator('.newer-build').count()==1)
    print('errors', errs); b.close()
