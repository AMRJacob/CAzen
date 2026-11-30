"""Desktop: double-click zooms in at the pointer (Alt/Shift+double-click out); the wheel zooms; a pinch at the sheet's edge keeps the point under the fingers."""
from common import *
from t_fix import extra
pdf=open('dense.pdf','rb').read()
zoom=lambda pg: float(re.search(r'scale\(([\d.]+)\)',pg.evaluate("document.querySelector('.sv-page').style.transform")).group(1))
def setup(p,**kw):
    b=p.chromium.launch(channel='chrome'); ctx=b.new_context(**kw); install(ctx,extra); signed_in(ctx)
    ctx.route(re.compile(r'.*/functions/v1/files.*'), lambda r: r.fulfill(status=200,content_type='application/json',body=json.dumps({'url':'https://stand-in.supabase.co/blob/sheet.pdf','configured':True,'bytes':0,'objects':0,'by_project':{}})))
    ctx.route(re.compile(r'.*/blob/sheet\.pdf'), lambda r: r.fulfill(status=200,content_type='application/pdf',body=pdf))
    pg=ctx.new_page(); pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.locator('td.p-name, .p-card').first.click(); pg.wait_for_timeout(400); pg.goto(BASE+'#/documents'); pg.wait_for_selector('text=A-101'); pg.locator('text=A-101').first.click(); pg.wait_for_timeout(4000)
    return b,ctx,pg
with sync_playwright() as p:
    b,ctx,pg=setup(p,viewport={'width':1440,'height':900})
    box=pg.locator('.sv-scroll').bounding_box(); x,y=box['x']+box['width']*0.3,box['y']+box['height']*0.4
    pg.mouse.dblclick(x,y); pg.wait_for_timeout(300); z1=zoom(pg)
    pg.mouse.dblclick(x,y); pg.wait_for_timeout(300); z2=zoom(pg)
    pg.keyboard.down('Alt'); pg.mouse.dblclick(x,y); pg.keyboard.up('Alt'); pg.wait_for_timeout(300); z3=zoom(pg)
    pg.mouse.move(x,y); [pg.mouse.wheel(0,-100) for _ in range(5)]; pg.wait_for_timeout(300); z4=zoom(pg)
    print(f'double-click: 1 → {z1:.2f} → {z2:.2f}; Alt+double-click → {z3:.2f}; wheel up ×5 → {z4:.2f}'); b.close()
    b,ctx,pg=setup(p,**PHONE); cdp=ctx.new_cdp_session(pg)
    box=pg.locator('.sv-scroll').bounding_box(); pb=pg.locator('.sv-page').bounding_box()
    # pinch with both fingers near the sheet's left edge; the point under the midpoint should stay put
    cx,cy=pb['x']+30,box['y']+box['height']/2
    T=lambda typ,pts: cdp.send('Input.dispatchTouchEvent',{'type':typ,'touchPoints':[{'x':a,'y':c,'id':i} for i,(a,c) in enumerate(pts)]})
    fx=lambda: pg.evaluate(f"(()=>{{const r=document.querySelector('.sv-page').getBoundingClientRect();return ({cx}-r.left)/r.width}})()")
    before=fx(); T('touchStart',[(cx-15,cy),(cx+15,cy)]); jumps=[]; prev=before
    for k in range(1,16):
        d=15+k*8; T('touchMove',[(cx-d,cy),(cx+d,cy)]); pg.wait_for_timeout(16); f=fx(); jumps.append(abs(f-prev)); prev=f
    T('touchEnd',[]); pg.wait_for_timeout(300)
    print(f'pinch at the edge: point under the fingers {before:.4f} → {prev:.4f} (largest jump between moves {max(jumps):.4f}) | zoom {zoom(pg):.2f}'); b.close()
