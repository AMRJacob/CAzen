"""Documentation photos put in order by dragging (Jacob, 12/14): a mouse drags at once; a finger holds a moment
first, so a swipe still scrolls; the order is saved to the page; a plain click still opens the photograph."""
from common import *
from t_touch import pad, visit
import json, re
pv=dict(visit); pv['photos']=['r2:'+PROJ+'/photos/%s.jpg'%n for n in ('A','B','C')]; pv['photo_labels']={}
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
        order=lambda: pg.locator('.nb-shot').evaluate_all("bs=>bs.map(b=>b.dataset.order.split('/').pop())")
        box=lambda i: pg.locator('.nb-shot').nth(i).bounding_box()
        print('PHONE' if phone else 'COMPUTER','| before:',order())
        c,a=box(2),box(0)
        if not phone:
            pg.mouse.move(c['x']+c['width']/2,c['y']+c['height']/2); pg.mouse.down(); pg.mouse.move(c['x']+c['width']/2-30,c['y']+c['height']/2,steps=3)
            pg.mouse.move(a['x']+10,a['y']+a['height']/2,steps=8); pg.wait_for_timeout(100)
            print('  while dragging: bar',pg.locator('.nb-shot-bar').count(),'| follower',pg.locator('.psheet-ghost').count()); pg.screenshot(path='dragphotos.png')
            pg.mouse.up(); pg.wait_for_timeout(500)
        else:
            cdp=ctx.new_cdp_session(pg); sx,sy=c['x']+c['width']/2,c['y']+c['height']/2; tx,ty=a['x']+8,a['y']+a['height']/2
            send=lambda k,pts: cdp.send('Input.dispatchTouchEvent',{'type':k,'touchPoints':[{'x':x,'y':y,'id':1} for (x,y) in pts]})
            # A quick swipe first: no drag.
            send('touchStart',[(sx,sy)]); [send('touchMove',[(sx-i*8,sy)]) for i in range(1,8)]; send('touchEnd',[]); pg.wait_for_timeout(300)
            print('  quick swipe: order',order(),'| nothing opened:',pg.locator('.nb-light').count()==0)
            send('touchStart',[(sx,sy)]); pg.wait_for_timeout(450)
            for i in range(1,13): send('touchMove',[(sx+(tx-sx)*i/12,sy+(ty-sy)*i/12)]); pg.wait_for_timeout(20)
            pg.screenshot(path='dragphotos_phone.png'); send('touchEnd',[]); pg.wait_for_timeout(500)
        print('  after:',order(),'| saved:',[x.get('photos') and [q.split('/').pop() for q in x['photos']] for x in patches][-1:],'| no photo window opened:',pg.locator('.nb-light').count()==0)
        pg.locator('.nb-shot').first.click(); pg.wait_for_timeout(400); print('  a plain click opens it:',pg.locator('.nb-light').count()==1)
        print('  errors:',errs); b.close()
run(False); pv['photos']=['r2:'+PROJ+'/photos/%s.jpg'%n for n in ('A','B','C')]; patches.clear(); run(True)
