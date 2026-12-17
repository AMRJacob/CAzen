"""The camera on an iPhone (Jacob, 12/14 on site): pinch to zoom and the lens buttons (0.5× on the ultra-wide where
the camera offers it, a crop where it doesn't); a photograph taken sideways turned upright; Rotate in the photo window
keeps the caption; Remove asks first."""
import sys; sys.argv=sys.argv[:1]
exec(open('t_punch.py').read().split('\nwith sync_playwright')[0])
A='aaaaaaaa-0000-4000-8000-000000000001'
state['visits']=[{'id':A,'project_id':PROJ,'kind':'punch','visited_on':'2026-12-14','title':'Walk','widgets':{},'created_by':UID,'created_at':'2026-12-14T10:00:00Z','updated_at':'2026-12-14T10:00:00Z'}]
state['obs']=[]
IPHONE='Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'
LENS="""(()=>{const g=MediaStreamTrack.prototype.getCapabilities;MediaStreamTrack.prototype.getCapabilities=function(){return {...(g?g.call(this):{}),zoom:{min:0.5,max:10,step:0.1}}};
window.__zooms=[];MediaStreamTrack.prototype.applyConstraints=function(c){window.__zooms.push(c);return Promise.resolve()}})()"""
dims="(()=>{const i=document.querySelector('.photo-viewer img');return i&&i.naturalWidth?[i.naturalWidth,i.naturalHeight]:null})()"
def pointer(pg,kind,pid,x,y): pg.evaluate(f"document.querySelector('.cam-view').dispatchEvent(new PointerEvent('{kind}',{{pointerId:{pid},clientX:{x},clientY:{y},bubbles:true,pointerType:'touch'}}))")
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
    for lens in (False,True):
        ctx=b.new_context(**PHONE,user_agent=IPHONE,permissions=['camera']); install(ctx,extra); signed_in(ctx)
        if lens: ctx.add_init_script(LENS)
        pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.locator('td.p-name, .p-card').first.click(); pg.wait_for_timeout(400)
        pg.goto(BASE+'#/field-notes/punch'); pg.wait_for_selector('.pb-list'); pg.locator('.pb-list:has-text("Walk")').tap(); pg.wait_for_selector('.pb-page'); pg.wait_for_timeout(500)
        pg.locator('.pb-with[title="Take a photo"]').tap(); pg.wait_for_selector('.cam'); pg.wait_for_function('document.querySelector(".cam-video").readyState>=2'); pg.wait_for_selector('.cam-zoom')
        print(('LENS ZOOM (0.5–10×)' if lens else 'NO LENS ZOOM (crop)'),'| buttons:',pg.locator('.cam-zoom button').all_inner_texts())
        if lens:
            pg.locator('.cam-zoom button',has_text='.5').tap(); pg.wait_for_timeout(200)
            print('  0.5 asks the lens for:',pg.evaluate('window.__zooms.slice(-1)'),'| buttons now:',pg.locator('.cam-zoom button').all_inner_texts())
            # Pinch out to double.
            pointer(pg,'pointerdown',1,150,400); pointer(pg,'pointerdown',2,250,400)
            for x in range(0,101,20): pointer(pg,'pointermove',2,250+x,400); pointer(pg,'pointermove',1,150-x,400)
            pointer(pg,'pointerup',1,50,400); pointer(pg,'pointerup',2,350,400); pg.wait_for_timeout(300)
            print('  pinch apart from 0.5×: last zoom asked',pg.evaluate('window.__zooms.slice(-1)'),'| buttons:',pg.locator('.cam-zoom button').all_inner_texts())
            pg.screenshot(path='/tmp/cam_lens.png')
        else:
            pg.locator('.cam-zoom button',has_text='2').tap(); pg.wait_for_timeout(200)
            print('  2× crops the picture:',pg.evaluate("document.querySelector('.cam-video').style.transform"),'| buttons:',pg.locator('.cam-zoom button').all_inner_texts())
            vw=pg.evaluate("[document.querySelector('.cam-video').videoWidth,document.querySelector('.cam-video').videoHeight]")
            # Held sideways, right edge down, rotation locked (the page stays upright).
            pg.evaluate("window.dispatchEvent(new DeviceOrientationEvent('deviceorientation',{alpha:0,beta:0,gamma:85}))")
            pg.locator('.cam-shutter').tap(); pg.wait_for_selector('.photo-viewer'); pg.wait_for_function("(()=>{const i=document.querySelector('.photo-viewer img');return !!(i&&i.naturalWidth)})()",timeout=15000)
            d=pg.evaluate(dims); print('  camera',vw,'→ photo kept',d,'| cropped to half and turned upright (taller than wide):',d[1]>d[0] and abs(d[1]-vw[0]/2)<2)
            pg.locator('.photo-viewer input').fill('Cracked tile')
            pg.locator('.nb-light-foot button[aria-label="Rotate"]').tap()
            pg.wait_for_function(f"(()=>{{const i=document.querySelector('.photo-viewer img');return i&&i.naturalWidth&&i.naturalWidth!=={d[0]}}})()",timeout=15000)
            d2=pg.evaluate(dims); print('  Rotate: photo now',d2,'| turned:',d2==[d[1],d[0]],'| caption kept:',pg.locator('.photo-viewer input').input_value())
            pg.screenshot(path='/tmp/cam_turned.png')
            # A long press on the photograph: its menu (no cover on a punch item, so Copy alone).
            bb=pg.locator('.nb-light-img').bounding_box(); cdp=ctx.new_cdp_session(pg); x,y=bb['x']+bb['width']/2,bb['y']+bb['height']/2
            cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y,'id':1}]}); pg.wait_for_timeout(750)
            cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]}); pg.wait_for_timeout(200)
            print('  long press menu:',pg.locator('.photo-menu button').all_inner_texts()); pg.screenshot(path='/tmp/cam_menu.png')
            pg.wait_for_timeout(800); pg.locator('.photo-menu-off').click(position={'x':8,'y':8}); pg.wait_for_timeout(200); print('  tap outside closes it:',pg.locator('.photo-menu').count()==0)
            print('  row order:', pg.locator('.nb-light-foot button').evaluate_all("bs=>bs.map(b=>b.getAttribute('aria-label'))"))
            pg.locator('.nb-light-foot button[aria-label="Remove"]').tap(); pg.wait_for_timeout(200)
            print('  Remove asks:',pg.locator('.photo-ask').inner_text().replace('\n',' | ') if pg.locator('.photo-ask').count() else None)
            pg.screenshot(path='/tmp/cam_ask.png')
            pg.locator('.photo-ask button:has-text("Keep it")').tap(); pg.wait_for_timeout(200)
            print('  Keep it: still there',pg.locator('.photo-viewer img').count()==1,'| question gone',pg.locator('.photo-ask').count()==0)
            pg.locator('.nb-light-foot button[aria-label="Remove"]').tap(); pg.locator('.photo-ask button:has-text("Remove")').tap(); pg.wait_for_timeout(300)
            print('  Close is there:', pg.locator('.photo-close').count()==1 if pg.locator('.photo-viewer').count() else 'n/a')
            print('  Remove, then Remove: window closed (none left)',pg.locator('.photo-viewer').count()==0)
        print('  errors:',errs); ctx.close()
    b.close()
