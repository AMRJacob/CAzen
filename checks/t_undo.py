"""Undo and redo on a notebook page (12/2): Ctrl/⌘+Z, Ctrl/⌘+Shift+Z, and Undo / Redo on the book's circle menu."""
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
    notes=lambda: [t.strip() for t in pg.locator('.nbd-card .nbd-card-text, .nbd-card-text').all_inner_texts()]
    last=lambda: [s_['notes'] for s_ in saved if 'notes' in s_][-1:] 
    def menu(label):
        pg.locator('.nb-menu .nb-menu-mark').first.click(); pg.wait_for_timeout(350)
        btn=pg.locator(f'.nb-menu .nb-menu-spot:has-text("{label}")').first
        dis=btn.is_disabled()
        if not dis: btn.click(); pg.wait_for_timeout(500)
        if pg.locator('.nb-menu.open').count(): pg.locator('.nb-menu .nb-menu-mark').first.click(); pg.wait_for_timeout(200)
        return not dis
    print('before: undo offered:', menu('Undo'))
    pg.fill('.nbd-type input','Brick chipped at sill'); pg.keyboard.press('Enter'); pg.wait_for_timeout(600)
    pg.fill('.nbd-type input','Drywall dent room 104'); pg.keyboard.press('Enter'); pg.wait_for_timeout(1800)
    print('two notes typed:', notes())
    pg.locator('body').click(position={'x':5,'y':5}) if not phone else None
    pg.keyboard.press('Control+z'); pg.wait_for_timeout(700)
    print('Ctrl+Z:', notes(), '| saved:', repr(last()))
    pg.keyboard.press('Control+z'); pg.wait_for_timeout(700)
    print('Ctrl+Z again:', notes())
    pg.keyboard.press('Control+Shift+z'); pg.wait_for_timeout(700)
    print('Ctrl+Shift+Z:', notes(), '| saved:', repr(last()))
    print('Undo on the circle menu:', menu('Undo'), notes())
    print('Redo on the circle menu:', menu('Redo'), notes())
    print('nothing more to redo:', not menu('Redo'))
    print('errors:', errs); b.close()
