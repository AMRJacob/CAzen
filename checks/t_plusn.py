"""+ on a category heading (12/2): a note typed straight into it, on the board and the spread; a note dragged onto another makes
a subcategory of it; block headings show they have a menu."""
from common import *
import json, sys
phone=len(sys.argv)>1
V={'id':'cccccccc-cccc-4ccc-8ccc-ccccccccc001','project_id':PROJ,'kind':'visit','visited_on':'2026-11-18','visited_at':'15:00:00','title':'Walk','weather':'x','names':None,
   'notes':'1. Envelope\n  a. sealant gap\n2. Unsorted','photos':[],'photo_labels':{},'pad_id':None,'issued_id':None,'location':None,'widgets':{},'created_at':'2026-11-18T15:00:00Z'}
saved=[]
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(**(PHONE if phone else {'viewport':{'width':1440,'height':900}}))
    install(ctx,{'site_visits':lambda r:[V],'PATCH:site_visits':lambda r:(saved.append(json.loads(r.post_data)),[{}])[1],'note_pads':[],'pad_marks':[],'observations':[],'observation_types':[],'project_people':[],'notebook_layouts':lambda r:None}); signed_in(ctx)
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    tap=lambda sel: (pg.tap if phone else pg.click)(sel)
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); tap('td.p-name, .p-card'); pg.wait_for_timeout(500)
    pg.goto(BASE+'#/field-notes/reports'); pg.wait_for_selector('.nb-toc li'); tap('.nb-toc li button'); pg.wait_for_timeout(700)
    if pg.locator('.nb-tabs').count(): tap('.nb-tabs button:has-text("Notes")'); pg.wait_for_timeout(300)
    if not phone:
        h=pg.locator('[data-title-menu] .nb-z-top h2:has-text("Notes")').first
        h.hover(); pg.wait_for_timeout(300)
        print('heading cursor:', h.evaluate("e=>getComputedStyle(e).cursor"), '| shadow on hover:', 'rgba' in h.evaluate("e=>getComputedStyle(e).boxShadow"), '| text selectable:', h.evaluate("e=>getComputedStyle(e).userSelect"))
        pg.locator('.nb-z-notes').first.screenshot(path='heading_hover.png')
        bb=h.bounding_box(); pg.mouse.click(bb['x']+bb['width']-5, bb['y']+bb['height']-3, button='right'); pg.wait_for_timeout(300)
        print('right-click at the edge of the heading opens:', pg.locator('.nb-tear-say').inner_text() if pg.locator('.nb-tear-say').count() else None)
        pg.mouse.click(1400, 880); pg.wait_for_timeout(300)
    last=lambda: [s_['notes'] for s_ in saved if 'notes' in s_][-1:]
    head=pg.locator('.nbd-box-head:has-text("Envelope")').first
    print('heading buttons:', [t for t in head.locator('button').all_inner_texts()])
    head.locator('button.nbd-plus').click() if not phone else head.locator('button.nbd-plus').tap(); pg.wait_for_timeout(300)
    print('typing box in Envelope:', pg.locator('.nbd-add-in input').get_attribute('placeholder'))
    pg.keyboard.type('Brick chipped at sill'); pg.keyboard.press('Enter'); pg.wait_for_timeout(400)
    pg.keyboard.type('Weep holes blocked'); pg.keyboard.press('Enter'); pg.wait_for_timeout(400)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(600)
    print('saved:', repr(last()), '| box open:', pg.locator('.nbd-add-in').count())
    # Drag "Weep holes blocked" onto the middle of "Brick chipped at sill": Brick becomes a subcategory holding it.
    src=pg.locator('.nbd-card:has-text("Weep holes blocked")').first; dst=pg.locator('.nbd-card:has-text("Brick chipped at sill")').first
    s0=src.bounding_box(); d0=dst.bounding_box(); x0,y0=s0['x']+40,s0['y']+s0['height']/2; x1,y1=d0['x']+d0['width']/2,d0['y']+d0['height']/2
    if phone:
        cdp=ctx.new_cdp_session(pg); T=lambda k,x,y: cdp.send('Input.dispatchTouchEvent',{'type':k,'touchPoints':[] if k=='touchEnd' else [{'x':x,'y':y,'id':1,'radiusX':10,'radiusY':10}]})
        T('touchStart',x0,y0); pg.wait_for_timeout(520)
        for i in range(1,11): T('touchMove',x0+(x1-x0)*i/10,y0+(y1-y0)*i/10); pg.wait_for_timeout(25)
        T('touchEnd',0,0)
    else:
        pg.mouse.move(x0,y0); pg.mouse.down(); pg.mouse.move((x0+x1)/2,(y0+y1)/2,steps=6); pg.mouse.move(x1,y1,steps=6); pg.wait_for_timeout(150); pg.mouse.up()
    pg.wait_for_timeout(900)
    print('dragged onto a note:', repr(last()), '| subcategory boxes:', pg.locator('.nbd-box.d1 .nbd-box-name').all_inner_texts())
    pg.screenshot(path='plusn_board.png')
    heading_menu(pg, ctx, '.nb-z-notes .nb-z-top h2', 'Spread out', touch=phone); pg.wait_for_selector('.nsp'); pg.wait_for_timeout(500)
    sh=pg.locator('.nsp .nbd-box-head:has-text("Envelope")').first
    (sh.locator('button.nbd-plus').tap() if phone else sh.locator('button.nbd-plus').click()); pg.wait_for_timeout(300)
    pg.keyboard.type('Mortar joints cracked'); pg.keyboard.press('Enter'); pg.wait_for_timeout(300); pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    print('spread +n into Envelope, spread still open:', pg.locator('.nsp').count()==1)
    (pg.tap if phone else pg.click)('.nsp-bar button:has-text("Done")'); pg.wait_for_timeout(800)
    print('saved:', repr(last()), '| errors:', errs); b.close()
