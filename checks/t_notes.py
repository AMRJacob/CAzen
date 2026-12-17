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
    pg.keyboard.type('Check hinge')
    fs=lambda: pg.evaluate("(()=>{const e=document.querySelector('.mk-note textarea, .mk-note-body');return parseFloat(getComputedStyle(e).fontSize)})()")
    f0=fs(); print('typing: + and − shown:', pg.locator('.mk-note-size button').all_inner_texts())
    pg.click('.mk-note-size button[aria-label="Larger text"]'); pg.click('.mk-note-size button[aria-label="Larger text"]'); pg.wait_for_timeout(200); f1=fs()
    pg.click('.mk-note-size button[aria-label="Smaller text"]'); pg.wait_for_timeout(200); f2=fs()
    print('text size: %.1f → ++ %.1f → − %.1f px | still typing: %s' % (f0, f1, f2, pg.locator('.mk-note textarea').count()))
    pg.mouse.click(*P(0.8,0.8)); pg.wait_for_timeout(400)
    sizes=[ (c[1].get('style') or {}).get('size') for c in calls if c[0]=='PATCH' and 'style' in (c[1] or {})]; print('sizes saved:', sizes)
    print('words in the box colour:', pg.evaluate("(()=>{const n=document.querySelector('.mk-note');return [getComputedStyle(n).borderTopColor, getComputedStyle(n.querySelector('.mk-note-body')).color]})()"))
    nb=lambda: pg.locator('.mk-note').first.bounding_box()
    b0=nb(); f3=fs(); se=pg.locator('.mk-note-corner.se').bounding_box(); n=len(calls)
    drag((se['x']+se['width']/2, se['y']+se['height']/2), (se['x']+se['width']/2+150, se['y']+se['height']/2+40))
    b1=nb(); print('corner: box %d×%d → %d×%d, text %.1f → %.1f px (unchanged) | saved:' % (b0['width'],b0['height'],b1['width'],b1['height'],f3,fs()), [list(c[1].keys()) for c in calls[n:] if c[0]=='PATCH'])
    b1=nb(); n=len(calls); drag((b1['x']+b1['width']/2, b1['y']+b1['height']/2), (b1['x']+b1['width']/2+60, b1['y']+b1['height']/2+30))
    print('dragged by its frame: moved', round(nb()['x']-b1['x']), round(nb()['y']-b1['y']))
    pg.click('.mk-note-lead'); pg.mouse.click(*P(0.1,0.75)); pg.wait_for_timeout(300)
    pg.click('.mk-note-lead'); pg.mouse.click(*P(0.9,0.2)); pg.wait_for_timeout(300)
    lead=[ (c[1].get('geometry') or {}).get('leaders') for c in calls if c[0]=='PATCH' and 'leaders' in (c[1].get('geometry') or {})]
    print('two leaders saved:', [[(round(p['x'],2),round(p['y'],2)) for p in l] for l in lead[-1:]], '| tips:', pg.locator('.mk-leader-tip').count())
    print('leader lines drawn (px wide):', pg.evaluate("[...document.querySelectorAll('.mk-svg g line, .mk-svg g path')].slice(0,2).map(e=>e.getAttribute('stroke-width'))"))
    t=pg.locator('.mk-leader-tip >> nth=1').bounding_box(); n=len(calls); drag((t['x']+t['width']/2,t['y']+t['height']/2),(t['x']+t['width']/2-80,t['y']+t['height']/2+60))
    print('a tip dragged:', [[(round(p['x'],2),round(p['y'],2)) for p in (c[1]['geometry'].get('leaders') or [])] for c in calls[n:] if c[0]=='PATCH'])
    pg.screenshot(path='/tmp/notes.png')
    n=len(calls); pg.locator('.mk-leader-tip >> nth=0').dblclick(); pg.wait_for_timeout(300); print('double-click a tip takes that one off:', [len(c[1]['geometry'].get('leaders') or []) for c in calls[n:] if c[0]=='PATCH'], '| tips:', pg.locator('.mk-leader-tip').count())
    n=len(calls); pg.click('.mk-foot button[aria-label="Undo"]'); pg.wait_for_timeout(300); print('undo puts it back:', [len(c[1]['geometry'].get('leaders') or []) for c in calls[n:] if c[0]=='PATCH'])
    print('errors:',errs); b.close()
