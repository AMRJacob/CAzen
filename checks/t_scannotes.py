"""Notes from a scan (12/2): copy the request, paste the AI's reply, see it as an outline, add it under the page's headings — on a phone, by touch."""
from common import *
import json
V={'id':'cccccccc-cccc-4ccc-8ccc-ccccccccc001','project_id':PROJ,'kind':'meeting','visited_on':'2026-11-18','visited_at':'10:00:00','title':'OAC','weather':None,'names':None,
   'notes':'1. Schedule\n  a. roof dryin by 12/5\n  b. Owner wants furnature date\n2. Submittals\n  a. door hardware resubmital\n3. Unsorted\n  a. Call roofer about flashing','photos':[],'photo_labels':{},'pad_id':None,'issued_id':None,'location':None,'widgets':{},'created_at':'2026-11-18T15:00:00Z'}
REPLY_OLD='1. Schedule\n   a. Roof dry-in by 12/5.\n   b. Owner requested the furniture delivery date.\n2. Submittals\n   a. Door hardware resubmittal.\n3. Roofing\n   a. Call the roofer about flashing.'
saved=[]
def at(pg,sel):
    el=pg.locator(sel).first; bb=el.bounding_box(); x,y=bb['x']+bb['width']/2,bb['y']+bb['height']/2
    top=pg.evaluate("([x,y])=>{const e=document.elementFromPoint(x,y);return e?(e.textContent||'').trim().slice(0,30)+' <'+e.tagName+' '+(e.className||'')+'>':'none'}",[x,y])
    return x,y,top,bb
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(**PHONE); ctx.grant_permissions(['clipboard-read','clipboard-write'])
    install(ctx,{'site_visits':lambda r:[V],'PATCH:site_visits':lambda r:(saved.append(json.loads(r.post_data).get('notes')),[{}])[1],'note_pads':[],'pad_marks':[],'observations':[],'observation_types':[],'project_people':[],'notebook_layouts':lambda r:None}); signed_in(ctx)
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.locator('.p-card, td.p-name').first.tap(); pg.wait_for_timeout(500)
    pg.goto(BASE+'#/field-notes/meetings'); pg.wait_for_selector('.nb-toc li'); pg.locator('.nb-toc li button').first.tap(); pg.wait_for_timeout(600)
    if pg.locator('.nb-tabs').count(): pg.locator('.nb-tabs button:has-text("Notes")').tap(); pg.wait_for_timeout(200)
    heading_menu(pg, ctx, '.nb-z-notes .nb-z-top h2', 'Notes from a scan', touch=True)
    pg.locator('.scan-notes button:has-text("Copy the request")').tap(); pg.wait_for_timeout(300)
    req=pg.evaluate("navigator.clipboard.readText()")
    print('request copied:', pg.locator('.scan-notes .aic-steps button.primary').inner_text(), '| uses the page headings:', 'Schedule; Submittals; Unsorted' in req, '| first line:', req.split('\n')[0][:110])
    reply="Here are your notes:\n\n1. Schedule\n   a. Roof dry-in moved to 12/9 [?].\n2. Site\n   a. Action: Carson — reset silt fence at north drive.\n      i. Washed out after Tuesday's rain."
    pg.locator('.scan-notes .aic-reply').fill(reply); pg.wait_for_timeout(200)
    print('preview:', pg.locator('.scan-say').inner_text(), '|', [t for t in pg.locator('.scan-preview li').all_inner_texts()], '| unsure marked:', pg.locator('.scan-unsure').count())
    pg.screenshot(path='scan_notes_phone.png')
    x,y,top,bb=at(pg,'.scan-notes .actions button:has-text("Add to the notes")'); print('Add button visible:', 0<y<pg.viewport_size['height'], 'on top:', top)
    pg.touchscreen.tap(x,y); pg.wait_for_timeout(1000)
    print('saved:'); print(saved[-1] if saved else None)
    print('on the page:', pg.locator('.nb-z-notes').inner_text()[:400].replace('\n',' / '))
    print('errors', errs)
