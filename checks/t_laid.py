"""The sheet viewer lays the page out at its zoomed size once it stops moving (Jacob, 12/1: A104 on the iPhone never
sharpened — a scaled layer is kept at its small size and magnified). Checks that nothing moves on screen when it
switches between the scaled picture and the laid-out page: the drawing, the sharp detail over it, an observation dot,
a markup; that the detail is drawn; and that the first touch turns it back into a picture. "phone" for a phone."""
from common import *
import common, sys
from t_fix import extra, S1, R1
PH=len(sys.argv)>1 and sys.argv[1]=='phone'
pdf=open('dense.pdf','rb').read()
OBS=[{'id':'00000000-0000-4000-8000-000000000001','project_id':PROJ,'set_id':None,'number':1,'ref':1,'type_id':None,'sheet_id':S1,'revision_id':R1,'region':{'x':0.5,'y':0.5},'title':'Sealant','detail':None,'status':'open','trade':'Glazing','area':None,'observed_on':'2026-11-30','due_on':None,'photos':[],'created_by':UID,'created_at':'2026-11-30T00:00:00Z','updated_at':'2026-11-30T00:00:00Z','visit_id':None,'also_on':[],'on_punch':False,'room':None,'tags':[]}]
ex=dict(extra); ex.update({'observations':OBS,'observation_types':[],'observation_tags':[]})
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); ctx=b.new_context(**(PHONE if PH else {'viewport':{'width':1440,'height':900},'device_scale_factor':2})); install(ctx,ex); signed_in(ctx)
    ctx.route(re.compile(r'.*/functions/v1/files.*'), lambda r: r.fulfill(status=200,content_type='application/json',body=json.dumps({'url':'https://stand-in.supabase.co/blob/sheet.pdf','configured':True})))
    ctx.route(re.compile(r'.*/blob/sheet\.pdf'), lambda r: r.fulfill(status=200,content_type='application/pdf',body=pdf))
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.locator('td.p-name, .p-card').first.click(); pg.wait_for_timeout(300)
    pg.goto(BASE+'#/documents'); pg.locator('text=A-101').first.click(); pg.wait_for_selector('.sv-page canvas'); pg.wait_for_timeout(2500)
    R="""(sel) => { const e = document.querySelector(sel); if (!e || getComputedStyle(e).display==='none') return null; const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(n => Math.round(n*10)/10) }"""
    state=lambda: pg.evaluate("""() => { const e = document.querySelector('.sv-page'); return { laid: e.classList.contains('laid'), w: e.style.width, wc: e.style.willChange || getComputedStyle(e).willChange, tf: e.style.transform.replace(/\\.\\d+/g,'') } }""")
    box=pg.locator('.sv-scroll').bounding_box(); cx,cy=box['x']+box['width']/2, box['y']+box['height']/2
    # Zoom in about the middle, by wheel on a desk, by the toolbar's zoom button on a phone.
    if PH:
        for _ in range(4): pg.evaluate("document.querySelectorAll('button[aria-label=\"Zoom in\"]').forEach(b=>b.click())") or pg.wait_for_timeout(80)
    else:
        pg.mouse.move(cx,cy)
        for _ in range(12): pg.mouse.wheel(0,-120); pg.wait_for_timeout(16)
    pg.wait_for_timeout(60)
    moving=state(); m={k:pg.evaluate(R,s) for k,s in [('page','.sv-page'),('canvas','.sv-page > canvas'),('dot','.obs-dot')]}
    pg.wait_for_timeout(2500)
    rest=state(); r={k:pg.evaluate(R,s) for k,s in [('page','.sv-page'),('canvas','.sv-page > canvas'),('dot','.obs-dot'),('detail','.sv-detail')]}
    print('while moving:', moving); print('at rest:     ', rest)
    print('same place on screen (within 0.5 px):', {k:(max(abs(a-b2) for a,b2 in zip(m[k],r[k]))<=0.5) if m[k] and r[k] else (m[k],r[k]) for k in ('page','canvas','dot')})
    print('detail drawn and over the view:', r['detail'] is not None and r['detail'][0]<=box['x']+1 and r['detail'][2]>=box['width']-2, r['detail'])
    det_rest=r['detail']
    # A drag: back to a picture at once, the detail in the same place on screen relative to the page.
    pg.mouse.move(cx,cy); pg.mouse.down(); pg.mouse.move(cx+40,cy+25,steps=4); pg.wait_for_timeout(40)
    mid=state(); dmid=pg.evaluate(R,'.sv-detail'); pg.mouse.up()
    print('dragging:', mid['laid'], mid['wc'], '| detail moved with the page by', [round(dmid[0]-det_rest[0]),round(dmid[1]-det_rest[1])] if dmid else None)
    pg.wait_for_timeout(1500); print('settled again:', state()['laid'])
    pg.screenshot(path='laid.png')
    print('errors:', errs); b.close()
