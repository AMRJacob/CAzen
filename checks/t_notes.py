"""Notes on a drawing (Jacob, 12/17): moved by dragging, scaled with their words by a corner, a leader by a button.\nDrawing markup tools (Jacob, 12/17): undo/redo over every change, line weight (and changing it after),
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
    L=pg.locator('.mk-layer').first.bounding_box()
    P=lambda x,y:(L['x']+L['width']*x, L['y']+L['height']*y)
    def drag(a,b,steps=8):
        pg.mouse.move(*a); pg.mouse.down()
        for k in range(1,steps+1): pg.mouse.move(a[0]+(b[0]-a[0])*k/steps, a[1]+(b[1]-a[1])*k/steps)
        pg.mouse.up(); pg.wait_for_timeout(350)
    pg.keyboard.press('t'); drag(P(0.3,0.3),P(0.45,0.36))
    pg.keyboard.type('Check hinge'); pg.mouse.click(*P(0.8,0.8)); pg.wait_for_timeout(400)
    post=[c[1] for c in calls if c[0]=='POST'][-1]; print('note made: type size', post['style'].get('size'), '| layer width', round(L['width']))
    nb=lambda: pg.locator('.mk-note').first.bounding_box()
    fs=lambda: pg.evaluate("parseFloat(getComputedStyle(document.querySelector('.mk-note-body')).fontSize)")
    b0=nb(); f0=fs(); print('note on screen:', round(b0['width']), 'x', round(b0['height']), 'px, text', f0, 'px | corners:', pg.locator('.mk-note-corner').count(), '| leader button:', pg.locator('.mk-note-lead').count())
    n=len(calls); drag((b0['x']+b0['width']/2, b0['y']+b0['height']/2), (b0['x']+b0['width']/2+120, b0['y']+b0['height']/2+60))
    b1=nb(); print('dragged by its frame (120, 60): moved', round(b1['x']-b0['x']), round(b1['y']-b0['y']), '| saved:', [list((c[1] or {}).keys()) for c in calls[n:] if c[0]=='PATCH'], '| still editing?', pg.locator('.mk-note textarea').count())
    n=len(calls); se=pg.locator('.mk-note-corner.se').bounding_box(); drag((se['x']+se['width']/2, se['y']+se['height']/2), (se['x']+se['width']/2+b1['width'], se['y']+se['height']/2+b1['height']))
    b2=nb(); f2=fs(); print('corner dragged out: box', round(b2['width']), 'x', round(b2['height']), '| text', round(f0,1), '->', round(f2,1), 'px | saved size:', [ (c[1].get('style') or {}).get('size') for c in calls[n:] if c[0]=='PATCH'])
    n=len(calls); nw=pg.locator('.mk-note-corner.nw').bounding_box(); drag((nw['x']+nw['width']/2, nw['y']+nw['height']/2), (nw['x']+nw['width']/2+b2['width']*0.6, nw['y']+nw['height']/2+b2['height']*0.6))
    print('corner dragged in: text', round(fs(),1), 'px | box', round(nb()['width']))
    pg.click('.mk-note-lead'); print('asks:', pg.locator('.mk-pointing').inner_text()); n=len(calls); pg.mouse.click(*P(0.1,0.7)); pg.wait_for_timeout(400)
    print('leader saved:', [ (c[1].get('geometry') or {}).get('leader') for c in calls[n:] if c[0]=='PATCH'], '| drawn:', pg.locator('.mk-svg .mk-leader, .mk-svg [data-leader], .mk-svg line, .mk-svg path').count()>0)
    pg.screenshot(path='/tmp/notes.png')
    n=len(calls); pg.click('.mk-note-unlead'); pg.wait_for_timeout(300); print('leader off:', [ 'leader' in (c[1].get('geometry') or {}) for c in calls[n:] if c[0]=='PATCH'])
    n=len(calls); pg.click('.mk-foot button[aria-label="Undo"]'); pg.wait_for_timeout(300); print('undo puts the leader back:', [ 'leader' in (c[1].get('geometry') or {}) for c in calls[n:] if c[0]=='PATCH'])
    nb3=nb(); pg.mouse.click(nb3['x']+nb3['width']/2, nb3['y']+nb3['height']/2); pg.wait_for_timeout(300); print('a click types into it:', pg.locator('.mk-note textarea').count())
    print('errors:',errs); b.close()
