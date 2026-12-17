"""Several markups at once (Jacob, 12/17): Shift-click to pick up several; colour, weight, move and scale together;
one undo; a swept box picks up what it touches; Delete takes them all."""
from common import *
from t_fix import extra, S1
def mk(i,kind,geo,body=None,style=None): return {'id':'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb%d'%i,'sheet_id':S1,'project_id':PROJ,'revision_id':extra['sheet_revisions'][0]['id'],'kind':kind,'geometry':geo,'style':style or {'colour':'#c0392b','width':2},'body':body,'created_by':UID,'created_at':'2026-11-19T10:00:0%dZ'%i,'updated_at':'2026-11-19T10:00:00Z'}
rows=[mk(1,'rect',{'x':0.2,'y':0.2,'w':0.12,'h':0.1}),mk(2,'ink',{'points':[[0.5,0.2],[0.52,0.24],[0.56,0.22],[0.6,0.28]]}),mk(3,'text',{'x':0.3,'y':0.5,'w':0.14,'h':0.06},'Check this',{'colour':'#c0392b','size':1})]
ex=dict(extra); ex['sheet_markups']=lambda r: rows; calls=[]
pdf=open('sheet.pdf','rb').read()
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); ctx=b.new_context(viewport={'width':1440,'height':900}); install(ctx,ex); signed_in(ctx)
    def w(route):
        m=route.request.method
        if m in ('PATCH','DELETE','POST'):
            i=re.search(r'id=eq\.([0-9a-f-]+)',route.request.url); calls.append((m, i.group(1)[-1] if i else None, json.loads(route.request.post_data) if route.request.post_data else None)); return route.fulfill(status=204,body='') if m!='DELETE' else route.fulfill(status=200,content_type='application/json',body='[{"id":"x"}]')
        route.fallback()
    ctx.route(re.compile(r'.*/rest/v1/sheet_markups.*'),w)
    ctx.route(re.compile(r'.*/functions/v1/files.*'), lambda r: r.fulfill(status=200,content_type='application/json',body=json.dumps({'url':'https://stand-in.supabase.co/blob/sheet.pdf','configured':True})))
    ctx.route(re.compile(r'.*/blob/sheet\.pdf'), lambda r: r.fulfill(status=200,content_type='application/pdf',body=pdf))
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.click('td.p-name'); pg.wait_for_timeout(300); pg.goto(BASE+'#/documents'); pg.click('text=A-101 >> nth=0'); pg.wait_for_timeout(2500)
    pg.click('button:has-text("Mark up")'); pg.wait_for_timeout(300); pg.keyboard.press('s'); pg.wait_for_timeout(200)
    L=pg.locator('.mk-layer').first.bounding_box(); P=lambda x,y:(L['x']+L['width']*x, L['y']+L['height']*y)
    def drag(a,bb,steps=8):
        pg.mouse.move(*a); pg.mouse.down()
        for k in range(1,steps+1): pg.mouse.move(a[0]+(bb[0]-a[0])*k/steps, a[1]+(bb[1]-a[1])*k/steps)
        pg.mouse.up(); pg.wait_for_timeout(400)
    since=lambda n: [(c[0],c[1]) for c in calls[n:]]
    pg.locator('.mk-pickable >> nth=0').click(); pg.locator('.mk-pickable >> nth=1').click(modifiers=['Shift']); pg.locator('.mk-note').click(modifiers=['Shift']); pg.wait_for_timeout(200)
    print('Shift-clicked three: frame', pg.locator('.mk-group').count(), '| count shown', pg.locator('.mk-group-count').inner_text() if pg.locator('.mk-group-count').count() else None)
    n=len(calls); pg.click('.mk-swatches .pad-swatch >> nth=1'); pg.wait_for_timeout(300); print('colour for all:', sorted(c[1] for c in calls[n:] if c[0]=='PATCH'))
    n=len(calls); pg.click('.mk-weights .pad-nib[aria-label="Broad line"]'); pg.wait_for_timeout(300); print('broad for the lines (not the note):', sorted((c[1],c[2]['style'].get('width')) for c in calls[n:] if c[0]=='PATCH'))
    g=pg.locator('.mk-group').bounding_box(); n=len(calls); drag((g['x']+g['width']/2, g['y']+g['height']/2),(g['x']+g['width']/2+100, g['y']+g['height']/2+50))
    print('moved together:', sorted(c[1] for c in calls[n:] if c[0]=='PATCH'), '| box now at', [ (round(c[2]['geometry']['x'],3), round(c[2]['geometry']['y'],3)) for c in calls[n:] if c[1]=='1'])
    se=pg.locator('.mk-group .mk-note-corner.se').bounding_box(); g=pg.locator('.mk-group').bounding_box(); n=len(calls)
    drag((se['x']+se['width']/2, se['y']+se['height']/2),(se['x']+se['width']/2+g['width']*0.5, se['y']+se['height']/2+g['height']*0.5))
    print('scaled together:', sorted(c[1] for c in calls[n:] if c[0]=='PATCH'), '| note size now', [c[2].get('style',{}).get('size') for c in calls[n:] if c[1]=='3'], '| box w', [round(c[2]['geometry']['w'],3) for c in calls[n:] if c[1]=='1'])
    n=len(calls); pg.click('.mk-foot button[aria-label="Undo"]'); pg.wait_for_timeout(400); print('one undo puts all three back:', sorted(c[1] for c in calls[n:] if c[0]=='PATCH'), [round(c[2]['geometry']['w'],3) for c in calls[n:] if c[1]=='1'])
    pg.screenshot(path='/tmp/multisel.png')
    pg.mouse.click(*P(0.9,0.9)); pg.wait_for_timeout(200); print('click on bare paper lets go:', pg.locator('.mk-group').count()==0 and pg.locator('.mk-pickable.on').count()==0)
    pg.keyboard.down('Shift'); drag(P(0.12,0.12),P(0.7,0.32)); pg.keyboard.up('Shift'); print('Shift-swept box picks up:', pg.locator('.mk-pickable.on').count(), '+ notes', pg.locator('.mk-note.on').count())
    n=len(calls); pg.keyboard.press('Delete'); pg.wait_for_timeout(400); print('Delete takes them:', sorted(c[1] for c in calls[n:] if c[0]=='DELETE'))
    print('errors:',errs); b.close()
