"""Notes from a scan, with the sign-in sheet (Jacob, 12/15): the request asks for the sheet when it isn't attached and
says how to write it; a reply with a SIGN-IN part shows who signed (new ones marked) and adds them to the page's
attendees along with the notes."""
from common import *
import json
V={'id':'cccccccc-cccc-4ccc-8ccc-ccccccccc002','project_id':PROJ,'kind':'meeting','visited_on':'2026-12-15','visited_at':'10:00:00','title':'OAC','weather':None,
   'names':'Jacob Smith | AMR Architects | jsmith@amr-architects.com','notes':'','widgets':{},'photos':[],'photo_labels':{},'cover_photo':None,'pad_id':None,'issued_id':None,'created_at':'2026-12-15T15:00:00Z'}
sent=[]
def patch(r): row=json.loads(r.post_data); sent.append(row); V.update(row); return [V]
REPLY='''SIGN-IN
Jacob Smith | AMR Architects |
Kennedy Stockton | Kinco Constructors | kstockton@kinco.com
Dana Wu [?] | University of Central Arkansas | dwu@uca.edu

NOTES
1. Schedule
  a. Steel arrives Friday.
2. Submittals
  a. Action: Kinco — resubmit the door hardware.'''
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); ctx=b.new_context(viewport={'width':1300,'height':950},permissions=['clipboard-read','clipboard-write'])
    install(ctx,{'site_visits':lambda r:[V],'PATCH:site_visits':patch,'observations':[],'observation_types':[],'note_pads':[],'pad_marks':[]}); signed_in(ctx)
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.locator('.p-name').first.click(); pg.wait_for_timeout(300)
    pg.goto(BASE+'#/field-notes/meetings'); pg.locator('.nb-toc li button').first.click(); pg.wait_for_selector('.nb-page'); pg.wait_for_timeout(500)
    heading_menu(pg, ctx, '.nb-z-notes .nb-z-top h2', 'Notes from a scan'); pg.wait_for_selector('.scan-notes')
    print('step 2 mentions the sign-in sheet:','sign-in sheet' in pg.locator('.scan-notes .aic-steps').inner_text())
    pg.locator('.scan-notes button:has-text("Copy the request")').click(); pg.wait_for_timeout(200)
    req=pg.evaluate('navigator.clipboard.readText()')
    print('request asks for a missing sheet:','Is there a sign-in sheet for this meeting? If so, attach it.' in req,'| says how to write it:','Name | Company | Email' in req and 'SIGN-IN' in req and 'NOTES' in req)
    pg.locator('.scan-notes .aic-reply').fill(REPLY); pg.wait_for_timeout(200)
    print('says:',pg.locator('.scan-signin .scan-say').inner_text())
    print('people shown:',pg.locator('.scan-people li').evaluate_all("ls=>ls.map(l=>l.innerText.replace(/\\n/g,' / ')+(l.classList.contains('new')?' [new]':''))"))
    print('notes counted:',pg.locator('.scan-notes p.scan-say').last.inner_text(),'| sign-in not in the outline preview:','Kinco Constructors' not in pg.locator('.scan-preview').inner_text())
    pg.screenshot(path='scan_signin.png')
    pg.locator('.scan-notes .actions button.primary').click(); pg.wait_for_timeout(800)
    last=[x for x in sent if 'names' in x]
    print('attendees saved:',last[-1]['names'].split('\n') if last else None)
    print('notes saved:',[x for x in sent if 'notes' in x][-1]['notes'].split('\n'))
    print('errors:',errs); b.close()
# The sign-in alone, after the notes are in.
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); ctx=b.new_context(viewport={'width':1300,'height':950})
    install(ctx,{'site_visits':lambda r:[V],'PATCH:site_visits':patch,'observations':[],'observation_types':[],'note_pads':[],'pad_marks':[]}); signed_in(ctx)
    pg=ctx.new_page(); pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.locator('.p-name').first.click(); pg.wait_for_timeout(300)
    pg.goto(BASE+'#/field-notes/meetings'); pg.locator('.nb-toc li button').first.click(); pg.wait_for_selector('.nb-page'); pg.wait_for_timeout(500)
    heading_menu(pg, ctx, '.nb-z-notes .nb-z-top h2', 'Notes from a scan'); pg.wait_for_selector('.scan-notes')
    n0=V['notes']
    pg.locator('.scan-notes .aic-reply').fill('SIGN-IN\nAnn Lee | Garver | alee@garver.com'); pg.wait_for_timeout(200)
    btn=pg.locator('.scan-notes .actions button.primary'); print('sign-in alone: button',btn.inner_text(),'| enabled',btn.is_enabled())
    btn.click(); pg.wait_for_timeout(700)
    print('  attendees now:',V['names'].split('\n')[-1],'| notes untouched:',V['notes']==n0); b.close()
