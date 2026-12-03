"""Punch items to another list from a phone (Jacob, 12/3): hold an item, tap others, Move to… / Copy to… a list
chosen from the project's other punch lists — no trip to that list to paste. Then the camera on an Android phone
(the same day): CAzen's own screen asks for the rear lens, and the photograph lands where the phone's camera's would."""
import sys; sys.argv=sys.argv[:1]
exec(open('t_punch.py').read().split('\nwith sync_playwright')[0])
A='aaaaaaaa-0000-4000-8000-000000000001'; B='aaaaaaaa-0000-4000-8000-000000000002'; C='aaaaaaaa-0000-4000-8000-000000000003'
def lst(i,t,d): return {'id':i,'project_id':PROJ,'kind':'punch','visited_on':d,'title':t,'widgets':{},'created_by':UID,'created_at':d+'T10:00:00Z','updated_at':d+'T10:00:00Z'}
state['visits']=[lst(A,'List A','2026-12-02'),lst(B,'List B','2026-12-01'),lst(C,'List C','2026-11-30')]
def mk(n,t,room,v): o=ob(n,t,room=room,visit_id=v); o['created_at']=f'2026-12-01T10:{n:02d}:00Z'; return o
state['obs']=[mk(1,'Alpha','Lobby',A),mk(2,'Bravo','Lobby',A),mk(3,'Charlie','Lobby',A),mk(4,'Delta','Roof',A)]
on=lambda v: sorted(o['title'] for o in state['obs'] if o['visit_id']==v or v in (o.get('also_on') or []))
ANDROID='Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
    ctx=b.new_context(**PHONE,user_agent=ANDROID,permissions=['camera']); install(ctx,extra); signed_in(ctx)
    ctx.add_init_script("""(()=>{const g=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      window.__asked=[];navigator.mediaDevices.getUserMedia=(c)=>{window.__asked.push(JSON.stringify(c.video));return g(c)}})()""")
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.locator('td.p-name, .p-card').first.click(); pg.wait_for_timeout(400)
    pg.goto(BASE+'#/field-notes/punch'); pg.wait_for_selector('.pb-list'); pg.locator('.pb-list:has-text("List A")').tap(); pg.wait_for_selector('.pb-item'); pg.wait_for_timeout(500)
    cdp=ctx.new_cdp_session(pg)
    def hold(t):
        h=pg.locator(f'.pb-item:has-text("{t}") .pb-item-main').bounding_box(); x,y=h['x']+h['width']/2,h['y']+h['height']/2
        cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y,'id':1}]}); pg.wait_for_timeout(700)
        cdp.send('Input.dispatchTouchEvent',{'type':'touchCancel','touchPoints':[]}); pg.wait_for_timeout(600)  # a phone sends no click after a long press
    # Hold Alpha: chosen, menu. Close it, tap Bravo to add it, Move to… from the bar.
    hold('Alpha'); print('menu after a hold:',pg.locator('.obs-menu button').all_inner_texts())
    pg.locator('.pick-menu-shade').tap(position={'x':10,'y':10}); pg.wait_for_timeout(200)
    pg.locator('.pb-item:has-text("Bravo") .pb-item-main').tap(); pg.wait_for_timeout(200)
    print('chosen:',pg.locator('.pb-item.chosen .pb-item-t').all_inner_texts(),'| bar:',pg.locator('.pb-selbar').inner_text().replace('\n',' · '))
    bar=pg.locator('.pb-selbar').bounding_box(); print('bar inside the screen:',bar['x']>=0 and bar['x']+bar['width']<=402)
    pg.locator('.pb-selbar button:has-text("Move to")').tap(); pg.wait_for_selector('.pb-send')
    print('asks:',pg.inner_text('.pb-send h3'),'| lists offered:',[x.replace('\n',' · ') for x in pg.locator('.pb-send-list button').all_inner_texts()])
    pg.screenshot(path='/tmp/punchsend_pick.png')
    pg.locator('.pb-send-list button:has-text("List B")').tap(); pg.wait_for_timeout(1200)
    print('after Move: A',on(A),'| B',on(B),'| on screen:',pg.locator('.pb-item .pb-item-t').all_inner_texts(),'| note:',pg.locator('.pb-selbar').inner_text().replace('\n',' · '))
    pg.screenshot(path='/tmp/punchsend_moved.png')
    # Copy Delta to List C from the hold menu.
    hold('Delta'); pg.locator('.obs-menu button:has-text("Copy to another list")').tap(); pg.wait_for_selector('.pb-send')
    pg.locator('.pb-send-list button:has-text("List C")').tap(); pg.wait_for_timeout(1200)
    print('after Copy: A',on(A),'| C',on(C),'| Deltas:',sum(1 for o in state['obs'] if o['title']=='Delta'))
    pg.locator('.pb-selbar button:has-text("Open it")').tap(); pg.wait_for_timeout(800)
    print('Open it →',pg.locator('.pb-name').input_value(),'| items:',pg.locator('.pb-item .pb-item-t').all_inner_texts())
    # The camera: CAzen's own screen, rear lens asked for.
    pg.locator('.pb-with[title="Take a photo"]').tap(); pg.wait_for_selector('.cam'); pg.wait_for_function('document.querySelector(".cam-video").readyState>=2'); pg.wait_for_timeout(400)
    print('camera screen:',pg.locator('.cam').count()==1,'| asked for:',pg.evaluate('window.__asked'),'| shutter ready:',pg.locator('.cam-shutter').is_enabled())
    pg.screenshot(path='/tmp/cam_open.png')
    pg.locator('.cam-shutter').tap(); pg.wait_for_timeout(1500)
    print('after the shutter: camera closed',pg.locator('.cam').count()==0,'| photo viewer open:',pg.locator('.photo-viewer, .pv').count()>0,
          '| camera still running:',pg.evaluate('!!document.querySelector("video")'))
    pg.screenshot(path='/tmp/cam_after.png')
    print('errors:',errs)
    # Not Android: the input is clicked as before (a file chooser).
    ctx2=b.new_context(**PHONE); install(ctx2,extra); signed_in(ctx2); q=ctx2.new_page()
    q.goto(BASE); q.wait_for_selector('text=Stand-in Office'); q.locator('td.p-name, .p-card').first.click(); q.wait_for_timeout(400)
    q.goto(BASE+'#/field-notes/punch'); q.wait_for_selector('.pb-list'); q.locator('.pb-list:has-text("List A")').tap(); q.wait_for_selector('.pb-page'); q.wait_for_timeout(400)
    with q.expect_file_chooser() as fc: q.locator('.pb-with[title="Take a photo"]').tap()
    print('iPhone-style browser: file chooser, capture =',q.evaluate('document.querySelector(\'input[capture]\').getAttribute("capture")'),'| CAzen camera shown:',q.locator('.cam').count())
    b.close()
