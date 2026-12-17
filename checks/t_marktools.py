"""Drawing markup tools (Jacob, 12/17): undo/redo over every change, line weight (and changing it after),
a highlighter; colours shared with the sketch pad."""
from common import *
from t_fix import extra, S1
ex=dict(extra); ex['sheet_markups']=lambda r: []; calls=[]
pdf=open('sheet.pdf','rb').read()
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); ctx=b.new_context(viewport={'width':1440,'height':900}); install(ctx,ex); signed_in(ctx)
    def mk(route):
        m=route.request.method
        if m in ('POST','PATCH','DELETE'):
            body=route.request.post_data; calls.append((m, json.loads(body) if body else None)); return route.fulfill(status=201 if m=='POST' else 204,body='[]' if m=='POST' else '')
        route.fallback()
    ctx.route(re.compile(r'.*/rest/v1/sheet_markups.*'),mk)
    ctx.route(re.compile(r'.*/functions/v1/files.*'), lambda r: r.fulfill(status=200,content_type='application/json',body=json.dumps({'url':'https://stand-in.supabase.co/blob/sheet.pdf','configured':True})))
    ctx.route(re.compile(r'.*/blob/sheet\.pdf'), lambda r: r.fulfill(status=200,content_type='application/pdf',body=pdf))
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.click('td.p-name'); pg.wait_for_timeout(300); pg.goto(BASE+'#/documents'); pg.click('text=A-101 >> nth=0'); pg.wait_for_timeout(2500)
    pg.click('button:has-text("Mark up")'); pg.wait_for_timeout(400)
    print('palette tools:',[x.get_attribute('aria-label') for x in pg.locator('.mk-grid button').all()])
    print('weights:',[x.get_attribute('aria-label') for x in pg.locator('.mk-weights button').all()],'| colours:',pg.locator('.mk-swatches .pad-swatch').count(),'| undo/redo:',pg.locator('.mk-foot button[aria-label="Undo"]').is_disabled(),pg.locator('.mk-foot button[aria-label="Redo"]').is_disabled())
    L=pg.locator('.mk-layer').first.bounding_box()
    def stroke(x0,y0,x1,y1):
        pg.mouse.move(L['x']+L['width']*x0,L['y']+L['height']*y0); pg.mouse.down()
        for k in range(1,9): pg.mouse.move(L['x']+L['width']*(x0+(x1-x0)*k/8),L['y']+L['height']*(y0+(y1-y0)*k/8))
        pg.mouse.up(); pg.wait_for_timeout(300)
    styles=lambda: pg.evaluate("[...document.querySelectorAll('.mk-layer svg path')].map(p=>[p.getAttribute('stroke'),p.getAttribute('stroke-width'),p.getAttribute('opacity')])")
    pg.keyboard.press('p'); pg.click('.mk-weights button[aria-label="Broad line"]'); stroke(0.2,0.3,0.4,0.35)
    print('broad pen stroke:',styles()[-1:],'| saved width:',[c[1].get('style') for c in calls if c[0]=='POST'][-1:])
    pg.keyboard.press('h'); print('highlighter colours:',pg.locator('.mk-swatches .pad-swatch').count()); stroke(0.2,0.5,0.5,0.5)
    print('highlight saved:',[c[1].get('style') for c in calls if c[0]=='POST'][-1:])
    # select the pen stroke, make it fine
    pg.keyboard.press('s'); pg.locator('.mk-pickable >> nth=0').click(); pg.wait_for_timeout(200)
    print('weight shown for the picked stroke:',pg.locator('.mk-weights button[aria-checked="true"]').get_attribute('aria-label'))
    pg.click('.mk-weights button[aria-label="Fine line"]'); pg.wait_for_timeout(300)
    print('after Fine on the picked stroke:',[c[1] for c in calls if c[0]=='PATCH'][-1:])
    n=len(calls)
    pg.click('.mk-foot button[aria-label="Undo"]'); pg.wait_for_timeout(300); print('undo 1 (weight back):',[c for c in calls[n:]])
    n=len(calls); pg.click('.mk-foot button[aria-label="Undo"]'); pg.wait_for_timeout(300); print('undo 2 (highlight off):',[c[0] for c in calls[n:]],'| paths:',len(styles()))
    n=len(calls); pg.keyboard.press('Control+z'); pg.wait_for_timeout(300); print('Ctrl+Z (stroke off):',[c[0] for c in calls[n:]],'| paths:',len(styles()))
    n=len(calls); pg.keyboard.press('Control+Shift+z'); pg.wait_for_timeout(300); print('Ctrl+Shift+Z (stroke back):',[c[0] for c in calls[n:]],'| paths:',len(styles()),'| redo still:',not pg.locator('.mk-foot button[aria-label="Redo"]').is_disabled())
    pg.screenshot(path='/tmp/marktools.png'); print('errors:',errs); b.close()
