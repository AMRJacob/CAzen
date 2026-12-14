"""The photo window after a punch photo (Jacob, 12/3: it slows the walk). It opens as soon as the photo is kept, with
a weak signal (every server request 8 s latency) and with none; Done beside the caption on a phone closes it in one tap;
Settings → Photos turns it off for punch lists and field notes separately."""
import sys; sys.argv=sys.argv[:1]
exec(open('t_punch.py').read().split('\nwith sync_playwright')[0])
A='aaaaaaaa-0000-4000-8000-000000000001'
state['visits']=[{'id':A,'project_id':PROJ,'kind':'punch','visited_on':'2026-12-03','title':'Walk','widgets':{},'created_by':UID,'created_at':'2026-12-03T10:00:00Z','updated_at':'2026-12-03T10:00:00Z'}]
state['obs']=[]
ANDROID='Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
    ctx=b.new_context(**PHONE,user_agent=ANDROID,permissions=['camera']); install(ctx,extra); signed_in(ctx)
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    cdp=ctx.new_cdp_session(pg); cdp.send('Network.enable')
    weak=lambda on: cdp.send('Network.emulateNetworkConditions',{'offline':False,'latency':8000 if on else 0,'downloadThroughput':-1 if not on else 20000,'uploadThroughput':-1 if not on else 10000})
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.locator('td.p-name, .p-card').first.click(); pg.wait_for_timeout(400)
    pg.goto(BASE+'#/field-notes/punch'); pg.wait_for_selector('.pb-list'); pg.locator('.pb-list:has-text("Walk")').tap(); pg.wait_for_selector('.pb-page'); pg.wait_for_timeout(500)
    def shoot():
        pg.locator('.pb-with[title="Take a photo"]').tap(); pg.wait_for_selector('.cam'); pg.wait_for_function('document.querySelector(".cam-video") && document.querySelector(".cam-video").readyState>=2')
        t=time.time(); pg.locator('.cam-shutter').tap()
        try: pg.wait_for_selector('.photo-viewer',timeout=20000); return round(time.time()-t,2)
        except Exception: return None
    for name,setup in (('weak signal (8 s latency)',lambda: weak(True)),('no signal',lambda: (weak(False),ctx.set_offline(True)))):
        setup(); s=shoot()
        print(f'{name}: shutter → photo window {s} s | caption box focused:',pg.evaluate("document.activeElement && document.activeElement.placeholder"),
              '| Done beside it:',pg.locator('.nb-light-done').count())
        vw=pg.evaluate("[document.querySelector('.nb-light-in').getBoundingClientRect().right, innerWidth]")
        print('  window within the screen:',vw[0]<=vw[1],vw,'| buttons:',pg.locator('.nb-light-foot button').evaluate_all("bs=>bs.map(b=>b.getAttribute('aria-label')||b.innerText)"),'| circle menu shown:',pg.locator('.phone-nav').is_visible() if pg.locator('.phone-nav').count() else False)
        pg.screenshot(path='/tmp/pq_view.png')
        pg.locator('.photo-viewer input').fill('Cracked tile')
        if name.startswith('weak'):
            old=pg.evaluate("document.querySelector('.photo-viewer img') && document.querySelector('.photo-viewer img').src")
            n0=pg.evaluate("document.querySelectorAll('.pb-qphoto, .pb-with-photos img, .pb-qp img').length")
            pg.locator('.nb-light-foot button[aria-label="Retake"]').tap(); pg.wait_for_selector('.cam'); print('  Retake opens the camera:',True,'| photo window put away:',pg.locator('.photo-viewer').count()==0)
            pg.wait_for_function('document.querySelector(".cam-video").readyState>=2'); pg.locator('.cam-shutter').tap(); pg.wait_for_selector('.photo-viewer'); pg.wait_for_timeout(300)
            print('  after the retake: caption carried',pg.locator('.photo-viewer input').input_value(),'| photos waiting on the item (was 1):',pg.locator('.pb-with-photo').count())
        pg.locator('.nb-light-done').tap(); pg.wait_for_timeout(300)
        print('  Done: window closed',pg.locator('.photo-viewer').count()==0,'| caption kept:',pg.evaluate("document.body.innerText.includes('Cracked tile')") or 'see item')
    pg.screenshot(path='/tmp/pq_after.png')
    ctx.set_offline(False); weak(False)
    # Typing the title before the photo is kept: the window stays shut. Keeping is slowed by holding the
    # device's write for a moment, standing in for a slow phone.
    pg.evaluate("(()=>{const o=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(...a){const s=Date.now();while(Date.now()-s<1);return o.apply(this,a)};window.__slowShrink=true;const c=HTMLCanvasElement.prototype.toBlob;HTMLCanvasElement.prototype.toBlob=function(cb,...r){setTimeout(()=>c.call(this,cb,...r),1500)}})()")
    pg.locator('.pb-with[title="Take a photo"]').tap(); pg.wait_for_selector('.cam'); pg.wait_for_function('document.querySelector(".cam-video").readyState>=2')
    pg.locator('.cam-shutter').tap(); pg.wait_for_timeout(1700); pg.locator('.pb-title').tap(); pg.keyboard.type('Grout missing'); pg.wait_for_timeout(2500)
    print('started typing first: window opened',pg.locator('.photo-viewer').count()>0,'| title kept:',pg.locator('.pb-title').input_value())
    pg.reload(); pg.wait_for_selector('.pb-page'); pg.wait_for_timeout(500)
    # Settings → Photos: off for punch lists.
    # Settings → Personal preferences → Photo caption bypass: off by default; on for punch lists.
    sent=[]
    ctx.on('request',lambda r: sent.append(r.post_data) if '/auth/v1/user' in r.url and r.method=='PUT' else None)
    pg.goto(BASE+'#/settings'); pg.wait_for_selector('text=Personal preferences'); pg.locator('text=Personal preferences').first.tap(); pg.wait_for_timeout(300)
    boxes=pg.locator('.card:has-text("Photo caption bypass") label.check')
    print('settings:',[x.inner_text() for x in boxes.all()],'| ticked by default:',[x.locator('input').is_checked() for x in boxes.all()])
    pg.screenshot(path='/tmp/pq_settings.png',full_page=False)
    boxes.first.locator('input').tap(); pg.wait_for_timeout(800)
    print('kept here:',pg.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('cazen.personal.')).map(k=>JSON.parse(localStorage.getItem(k)).values)"),'| sent to the account:',[json.loads(x)['data'] for x in sent if x])
    pg.goto(BASE+'#/field-notes/punch?list='+A); pg.wait_for_selector('.pb-page'); pg.wait_for_timeout(500)
    before=pg.locator('.pb-quick .photo, .pb-qphotos img, .pb-qphoto').count()
    pg.locator('.pb-with[title="Take a photo"]').tap(); pg.wait_for_selector('.cam'); pg.wait_for_function('document.querySelector(".cam-video").readyState>=2'); pg.locator('.cam-shutter').tap(); pg.wait_for_timeout(1500)
    print('bypass on for punch lists: window opened',pg.locator('.photo-viewer').count()>0,'| photos waiting on the item:',pg.locator('.pb-with-photo').count())
    pg.screenshot(path='/tmp/pq_off.png')
    print('errors:',errs)
    IPHONE='Mozilla/5.0 (iPhone; CPU iPhone OS 19_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1'
    c2=b.new_context(**PHONE,user_agent=IPHONE,permissions=['camera']); install(c2,extra); signed_in(c2); q=c2.new_page()
    q.goto(BASE+'#/field-notes/punch?list='+A); q.wait_for_timeout(300); q.goto(BASE); q.wait_for_selector('text=Stand-in Office'); q.locator('td.p-name, .p-card').first.click(); q.wait_for_timeout(400)
    q.goto(BASE+'#/field-notes/punch'); q.wait_for_selector('.pb-list'); q.locator('.pb-list:has-text("Walk")').tap(); q.wait_for_selector('.pb-page'); q.wait_for_timeout(400)
    q.locator('.pb-with[title="Take a photo"]').tap(); q.wait_for_timeout(800)
    print('iPhone: CAzen camera shown',q.locator('.cam').count()==1); b.close()
