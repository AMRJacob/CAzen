"""+n and +c on a category heading (12/2): a note typed straight into it, a subcategory under it; on the board and the spread."""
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
    head.locator('button:has-text("+n")').click() if not phone else head.locator('button:has-text("+n")').tap(); pg.wait_for_timeout(300)
    print('typing box in Envelope:', pg.locator('.nbd-add-in input').get_attribute('placeholder'))
    pg.keyboard.type('Brick chipped at sill'); pg.keyboard.press('Enter'); pg.wait_for_timeout(400)
    pg.keyboard.type('Weep holes blocked'); pg.keyboard.press('Enter'); pg.wait_for_timeout(400)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(600)
    print('saved:', repr(last()), '| box open:', pg.locator('.nbd-add-in').count())
    (head.locator('button:has-text("+c")').tap() if phone else head.locator('button:has-text("+c")').click()); pg.wait_for_timeout(300)
    pg.keyboard.press('Control+a'); pg.keyboard.type('Masonry'); pg.keyboard.press('Enter'); pg.wait_for_timeout(700)
    print('+c then named:', repr(last()))
    pg.screenshot(path='plusn_board.png')
    heading_menu(pg, ctx, '.nb-z-notes .nb-z-top h2', 'Spread out', touch=phone); pg.wait_for_selector('.nsp'); pg.wait_for_timeout(500)
    sh=pg.locator('.nsp .nbd-box-head:has-text("Envelope")').first
    (sh.locator('button:has-text("+n")').tap() if phone else sh.locator('button:has-text("+n")').click()); pg.wait_for_timeout(300)
    pg.keyboard.type('Mortar joints cracked'); pg.keyboard.press('Enter'); pg.wait_for_timeout(300); pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    print('spread +n into Envelope, spread still open:', pg.locator('.nsp').count()==1)
    (pg.tap if phone else pg.click)('.nsp-bar button:has-text("Done")'); pg.wait_for_timeout(800)
    print('saved:', repr(last()), '| errors:', errs); b.close()
