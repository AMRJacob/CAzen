"""Documentation photos (12/18): Ctrl/Shift-click choose several; dragging one chosen moves them all together,
in their order; a plain click still opens one and lets the choice go."""
from common import *
from t_touch import pad, visit
import json, re
pv=dict(visit); pv['photos']=['r2:'+PROJ+'/photos/%s.jpg'%n for n in ('A','B','C','D','E')]; pv['photo_labels']={}
patches=[]
def patch(r):
    row=json.loads(r.post_data); patches.append(row); pv.update(row); return [pv]
ex={'site_visits':lambda r:[pv],'PATCH:site_visits':patch,'note_pads':[pad],'pad_marks':[],'observations':[],'observation_types':[]}
jpg=open('site.jpg','rb').read()
def run(phone):
    with sync_playwright() as p:
        b=p.chromium.launch(channel='chrome'); ctx=b.new_context(**(PHONE if phone else dict(viewport={'width':1300,'height':950}))); install(ctx,ex); signed_in(ctx)
        ctx.route(re.compile(r'.*/functions/v1/files.*'), lambda r: r.fulfill(status=200,content_type='application/json',body=json.dumps({'url':'https://stand-in.supabase.co/blob/site.jpg','configured':True})))
        ctx.route(re.compile(r'.*/blob/site\.jpg'), lambda r: r.fulfill(status=200,content_type='image/jpeg',body=jpg))
        pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        pg.add_init_script("try{localStorage.setItem('cazen.visits.widgets','1')}catch(e){}")
        pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.locator('.p-name').first.click(); pg.wait_for_timeout(400)
        pg.goto(BASE+'#/field-notes/reports'); pg.locator('.nb-toc li button').first.click(); pg.wait_for_selector('.nb-page'); pg.wait_for_timeout(600)
        if not pg.locator('.nb-gallery').first.is_visible():
            t=pg.locator('[role=tab]:has-text("Photo"), .pg-tab:has-text("Photo"), button:has-text("Photos")').first
            if t.count(): t.click(); pg.wait_for_timeout(400)
        g=pg.locator('.nb-gallery'); g.scroll_into_view_if_needed(); pg.wait_for_selector('.nb-shot img'); pg.wait_for_timeout(300)
        shot=lambda i: pg.locator('.nb-shot').nth(i)
        order=lambda: pg.locator('.nb-shot').evaluate_all("bs=>bs.map(b=>b.dataset.order.split('/').pop()[0])")
        saved=lambda: [''.join(q.split('/').pop()[0] for q in x['photos']) for x in patches if x.get('photos')][-1:]
        def drag(i, j, right=True):
            c,a=shot(i).bounding_box(),shot(j).bounding_box()
            pg.mouse.move(c['x']+c['width']/2,c['y']+c['height']/2); pg.mouse.down(); pg.mouse.move(c['x']+c['width']/2+20,c['y']+c['height']/2,steps=3)
            tx=a['x']+a['width']-6 if right else a['x']+6
            pg.mouse.move(tx,a['y']+a['height']/2,steps=8); pg.wait_for_timeout(120)
            r=(pg.locator('.nb-shot-count').inner_text() if pg.locator('.nb-shot-count').count() else None, pg.locator('.nb-shot.lifted').count())
            pg.mouse.up(); pg.wait_for_timeout(500); return r
        print('before:', order())
        shot(1).click(modifiers=['Control']); shot(3).click(modifiers=['Control']); pg.wait_for_timeout(200)
        print('Ctrl-click B, D: chosen', pg.locator('.nb-shot.picked').count(), '| note:', pg.inner_text('.nb-shot-say'), '| nothing opened:', pg.locator('.nb-light').count()==0)
        print('dragging B to the end: badge, lifted =', drag(1, 4), '| order', order(), '| saved', saved())
        shot(0).click(); pg.wait_for_timeout(200); print('plain click opens one:', pg.locator('.nb-light').count()==1, '| choice let go:', pg.locator('.nb-shot.picked').count()==0)
        pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
        [pg.locator('.nb-light-foot button').last.click() if pg.locator('.nb-light-foot button').count() else None, pg.wait_for_timeout(400)]
        shot(2).click(modifiers=['Shift']); shot(4).click(modifiers=['Shift']); pg.wait_for_timeout(200)
        print('Shift-click a run (3rd to 5th): chosen', [b for b,c in zip(order(), pg.locator('.nb-shot').evaluate_all("bs=>bs.map(b=>b.classList.contains('picked'))")) if c])
        print('dragged to the front:', drag(3, 0, right=False), '| order', order(), '| saved', saved())
        print('chosen before:', [b for b,c in zip(order(), pg.locator('.nb-shot').evaluate_all("bs=>bs.map(b=>b.classList.contains('picked'))")) if c])
        shot(0).click(modifiers=['Shift']); pg.wait_for_timeout(200)
        print('Shift-click a chosen one again lets it go: chosen', [b for b,c in zip(order(), pg.locator('.nb-shot').evaluate_all("bs=>bs.map(b=>b.classList.contains('picked'))")) if c])
        g=pg.locator('.nb-gallery').bounding_box(); L=shot(4).bounding_box(); F=shot(0).bounding_box()
        def drag_to(i, x, y):
            c=shot(i).bounding_box(); pg.mouse.move(c['x']+c['width']/2,c['y']+c['height']/2); pg.mouse.down(); pg.mouse.move(c['x']+c['width']/2+20,c['y']+c['height']/2,steps=3)
            pg.mouse.move(x,y,steps=8); pg.wait_for_timeout(120); bar=pg.locator('.nb-shot-bar').count(); pg.mouse.up(); pg.wait_for_timeout(500); return bar
        print('gallery', [round(g[k]) for k in ('y','height')], '| last photo bottom', round(L['y']+L['height']))
        print('dragged into the space right of the last photo: bar', drag_to(1, min(g['x']+g['width']-8, L['x']+L['width']+40), L['y']+L['height']/2), '| order', order(), '| saved', saved())
        below=L['y']+L['height']+25
        if below < g['y']+g['height']:
            print('dragged into a blank row under the first column: bar', drag_to(1, F['x']+10, below), '| order', order(), '| saved', saved())
        else: print('no blank row under the photos in this layout')
        pg.screenshot(path='multiphotos.png')
        print('  errors:',errs); b.close()
run(False)
