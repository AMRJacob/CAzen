"""Changing a note's words shows all of them (12/2): the box wraps and grows, on the board and on the spread; double-click
and right-click both open it."""
from common import *
import json, sys
LONG='Sealant at the storefront head is missing along the north elevation from grid 3 to grid 7; contractor to remove and replace per spec 07 92 00 before the next rain'
V={'id':'cccccccc-cccc-4ccc-8ccc-ccccccccc001','project_id':PROJ,'kind':'visit','visited_on':'2026-11-18','visited_at':'15:00:00','title':'Walk','weather':'x','names':None,
   'notes':'1. Envelope\n  a. '+LONG+'\n2. Unsorted\n  a. drywall dent','photos':[],'photo_labels':{},'pad_id':None,'issued_id':None,'location':None,'widgets':{},'created_at':'2026-11-18T15:00:00Z'}
saved=[]
def fits(pg):
    return pg.evaluate("(()=>{const t=document.querySelector('textarea.nbd-edit');if(!t)return null;return {all_seen:t.scrollHeight<=t.clientHeight+3&&t.scrollWidth<=t.clientWidth+1, lines:Math.round(t.clientHeight/parseFloat(getComputedStyle(t).lineHeight)), words:t.value.length}})()")
with sync_playwright() as p:
    for name,kw in [('desk',{'viewport':{'width':1440,'height':900}}),('phone',PHONE)]:
        b=p.chromium.launch(); ctx=b.new_context(**kw)
        install(ctx,{'site_visits':lambda r:[V],'PATCH:site_visits':lambda r:(saved.append(json.loads(r.post_data).get('notes')),[{}])[1],'note_pads':[],'pad_marks':[],'observations':[],'observation_types':[],'project_people':[],'notebook_layouts':lambda r:None}); signed_in(ctx)
        pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        phone=name=='phone'; tap=lambda sel: (pg.tap if phone else pg.click)(sel)
        pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); tap('td.p-name, .p-card'); pg.wait_for_timeout(500)
        pg.goto(BASE+'#/field-notes/reports'); pg.wait_for_selector('.nb-toc li'); tap('.nb-toc li button'); pg.wait_for_timeout(700)
        if pg.locator('.nb-tabs').count(): tap('.nb-tabs button:has-text("Notes")'); pg.wait_for_timeout(300)
        pg.wait_for_selector('.nbd-card')
        card=pg.locator('.nbd-card:has-text("Sealant at the storefront")').first; bb=card.bounding_box(); x,y=bb['x']+30,bb['y']+bb['height']/2
        if not phone:
            pg.mouse.dblclick(x,y); pg.wait_for_timeout(300)
            print(name,'board — double-click opens it:', pg.locator('textarea.nbd-edit').count()==1, '| all the words in view:', fits(pg))
            pg.screenshot(path='editwords_board.png'); pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
            pg.mouse.click(x,y,button='right'); pg.wait_for_timeout(300)
            print(name,'board — right-click opens it:', pg.locator('textarea.nbd-edit').count()==1)
            pg.keyboard.press('End'); pg.keyboard.type(' (photos taken)'); pg.keyboard.press('Enter'); pg.wait_for_timeout(900)
            print('  saved ends:', (saved[-1] or '').split('\n')[1][-40:] if saved else None)
        else:
            cdp=ctx.new_cdp_session(pg)
            cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y,'id':1}]}); pg.wait_for_timeout(520)
            cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]}); pg.wait_for_timeout(300)
            print(name,'board — hold opens it:', pg.locator('textarea.nbd-edit').count()==1, '| all the words in view:', fits(pg))
            pg.screenshot(path='editwords_phone.png'); pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
        # The spread
        heading_menu(pg, ctx, '.nb-z-notes .nb-z-top h2', 'Spread out', touch=phone); pg.wait_for_selector('.nsp'); pg.wait_for_timeout(500)
        it=pg.locator('.nsp .nbd-card:has-text("Sealant at the storefront")').first; it.scroll_into_view_if_needed(); bb=it.bounding_box(); x,y=bb['x']+20,bb['y']+min(bb['height']/2,14)
        if not phone:
            pg.mouse.dblclick(x,y); pg.wait_for_timeout(300)
            print(name,'spread — double-click opens it:', pg.locator('textarea.nbd-edit').count()==1, '| all the words in view:', fits(pg))
            pg.screenshot(path='editwords_spread.png'); pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
            pg.mouse.click(x,y,button='right'); pg.wait_for_timeout(300)
            print(name,'spread — right-click:', pg.locator('textarea.nbd-edit').count()==1, '| all in view:', fits(pg))
        else:
            cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y,'id':1}]}); pg.wait_for_timeout(560)
            cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]}); pg.wait_for_timeout(300)
            print(name,'spread — hold:', pg.locator('textarea.nbd-edit').count()==1, '| all in view:', fits(pg))
        print('  errors:', errs); b.close()
