"""On a phone (402 px, 3x, CPU ÷4), a dense sheet pinched to about 6x and then nudged every 0.4 s, as a hand does:
does the sharp redraw land, and how fine is what is on screen?"""
import sys
from common import *
from t_fix import extra
pdf=open('dense.pdf','rb').read()
def run(base,label):
    with sync_playwright() as p:
        b=p.chromium.launch(channel='chrome'); ctx=b.new_context(**PHONE); install(ctx,extra); signed_in(ctx)
        ctx.route(re.compile(r'.*/functions/v1/files.*'), lambda r: r.fulfill(status=200,content_type='application/json',body=json.dumps({'url':'https://stand-in.supabase.co/blob/sheet.pdf','configured':True,'bytes':0,'objects':0,'by_project':{}})))
        ctx.route(re.compile(r'.*/blob/sheet\.pdf'), lambda r: r.fulfill(status=200,content_type='application/pdf',body=pdf))
        pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        pg.goto(base); pg.wait_for_selector('text=Stand-in Office'); pg.locator('td.p-name, .p-card').first.click(); pg.wait_for_timeout(400); pg.goto(base+'#/documents'); pg.wait_for_selector('text=A-101'); pg.locator('text=A-101').first.click(); pg.wait_for_timeout(9000)
        cdp=ctx.new_cdp_session(pg); cdp.send('Emulation.setCPUThrottlingRate',{'rate':4})
        vp=pg.locator('.sv-scroll').first.bounding_box(); cx,cy=vp['x']+vp['width']/2,vp['y']+vp['height']/2
        T=lambda typ,pts: cdp.send('Input.dispatchTouchEvent',{'type':typ,'touchPoints':[{'x':x,'y':y,'id':i} for i,(x,y) in enumerate(pts)]})
        # pinch out from 40 px apart to 240 px apart, three times (about 6x)
        for _ in range(1):
            T('touchStart',[(cx-20,cy),(cx+20,cy)])
            for k in range(1,13): d=20+k*10; T('touchMove',[(cx-d,cy),(cx+d,cy)]); pg.wait_for_timeout(16)
            T('touchEnd',[]); pg.wait_for_timeout(250)
        z=pg.evaluate("document.querySelector('.sv-page').style.transform")
        # a hand on site: one-finger nudges of a few pixels every 0.4 s for 8 s
        t0=time.time(); landed=None
        for k in range(20):
            x,y=cx+(k%3-1)*6,cy+(k%2)*6
            T('touchStart',[(x,y)]); T('touchMove',[(x+5,y+4)]); T('touchEnd',[]); pg.wait_for_timeout(400)
            if landed is None and pg.evaluate("getComputedStyle(document.querySelector('.sv-detail')).display")=='block': landed=round(time.time()-t0,1)
        pg.wait_for_timeout(4000)
        info=pg.evaluate("""(()=>{const d=document.querySelector('.sv-detail'), base=d.previousElementSibling||document.querySelector('.sv-page canvas');
          const page=document.querySelector('.sv-page'), m=/scale\\(([\\d.]+)\\)/.exec(page.style.transform), z=m?+m[1]:1;
          const cssW=parseFloat(base.style.width)||base.getBoundingClientRect().width/z;
          const baseFine=base.width/cssW/z/devicePixelRatio;
          const detFine=d.style.display==='block'? d.width/parseFloat(d.style.width)/z/devicePixelRatio : 0;
          return {zoom:z.toFixed(2), base_px:base.width+'x'+base.height, screen_px_per_image_px_base:baseFine.toFixed(2), detail_shown:d.style.display==='block', detail_fineness:detFine.toFixed(2)}})()""")
        print(f'{label}: zoom {info["zoom"]} | whole-sheet canvas {info["base_px"]} (fineness {info["screen_px_per_image_px_base"]} of the screen) | sharp redraw landed during the nudging: {landed if landed is not None else "no"} s | shown after: {info["detail_shown"]} at {info["detail_fineness"]} of the screen | errors {errs[:2]}')
        pg.screenshot(path=f'fieldzoom_{label}.png'); b.close()
import time
run('http://localhost:4190/','before'); run(BASE,'after')
