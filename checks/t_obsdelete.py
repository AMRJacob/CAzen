"""Deleting an observation (Jacob, 11/30): right-click (or hold) a row in the Observations list → Delete…, and Delete at
the bottom right of the observation window. Both ask first. One made with no signal and never sent is removed with nothing
sent to the server. "phone" for a phone, by touch."""
from common import *
import json, sys
PH=len(sys.argv)>1 and sys.argv[1]=='phone'
TYPES=[{'id':'t-nc','name':'Non-conforming','is_punch':False,'position':0}]
def ob(n,title,photos=[]):
    c=f'2026-11-2{n}T15:00:00Z'
    return {'id':f'00000000-0000-4000-8000-0000000000{n:02d}','project_id':PROJ,'set_id':None,'number':n,'ref':n,'type_id':'t-nc','sheet_id':None,'revision_id':None,'region':None,'title':title,'detail':None,'status':'open','trade':'Glazing','area':None,'observed_on':c[:10],'due_on':None,'photos':photos,'created_by':UID,'created_at':c,'updated_at':c,'visit_id':None,'also_on':[],'on_punch':False}
OBS=[ob(1,'Sealant at storefront'),ob(2,'Cracked block'),ob(3,'Door closer')]
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(**(PHONE if PH else {'viewport':{'width':1366,'height':900}}))
    log=[]; sent=[]
    def post(r):
        row=json.loads(r.post_data); row=row[0] if isinstance(row,list) else row; sent.append(row); return row
    install(ctx,{'site_visits':[],'observations':lambda r:[o for o in OBS if o['id'] not in gone],'observation_types':TYPES,'POST:observations':post,'note_pads':[],'pad_marks':[],'project_people':[],'observation_tags':[]},log=log); signed_in(ctx)
    gone=set()
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.locator('td.p-name, .p-card').first.click(); pg.wait_for_timeout(500)
    pg.goto(BASE+'#/field-notes/observations'); pg.wait_for_selector('.obs-list'); pg.wait_for_timeout(500)
    titles=lambda: pg.locator('.obs-title').all_inner_texts()
    deletes=lambda: [u.split('?')[1] for m,u in log if m=='DELETE' and '/observations' in u]
    row=lambda t: pg.locator(f'.obs-row:has(.obs-title:text-is("{t}"))')
    def menu_on(t):
        if PH:
            bb=row(t).locator('.obs-row-side').bounding_box(); x,y=bb['x']+4,bb['y']+bb['height']/2
            cdp=ctx.new_cdp_session(pg)
            cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y,'id':1}]}); pg.wait_for_timeout(700)
            cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]}); pg.wait_for_timeout(250)
        else:
            row(t).locator('.obs-row-main').click(button='right', position={'x':4,'y':8}); pg.wait_for_timeout(200)
    def tap(sel):
        (pg.locator(sel).first.tap() if PH else pg.locator(sel).first.click()); pg.wait_for_timeout(300)
    print('list:', titles())
    menu_on('Cracked block')
    print('menu:', pg.locator('.obs-menu').inner_text().split('\n'), '| form opened by the hold:', pg.locator('.obs-form').count())
    tap('.obs-menu button:has-text("Delete")')
    print('asks:', pg.locator('.obs-delete h3').inner_text(), '|', pg.locator('.obs-delete .muted').inner_text())
    tap('.obs-delete button:has-text("Keep it")'); print('kept: dialog', pg.locator('.obs-delete').count(), '| deletes sent', deletes(), '|', titles())
    menu_on('Cracked block'); tap('.obs-menu button:has-text("Delete")'); gone.add(OBS[1]['id']); tap('.obs-delete button:has-text("Delete it")'); pg.wait_for_timeout(400)
    print('deleted from menu:', deletes(), '|', titles())
    pg.screenshot(path='obsdel_list.png')
    # From the window: Delete at the bottom right, away from Save / Cancel.
    tap('.obs-title:text-is("Door closer")'); pg.wait_for_selector('.obs-form')
    d=pg.locator('.obs-delete-btn').bounding_box(); s=pg.locator('.obs-form .actions button.primary').bounding_box(); f=pg.locator('.obs-form').bounding_box()
    print(f"window: Delete at right edge {round(f['x']+f['width']-(d['x']+d['width']))}px in, {round(d['x']-(s['x']+s['width']))}px right of Save, same row {abs(d['y']-s['y'])<4}")
    pg.locator('.obs-delete-btn').scroll_into_view_if_needed(); pg.screenshot(path='obsdel_form.png')
    tap('.obs-delete-btn'); gone.add(OBS[2]['id']); tap('.obs-delete button:has-text("Delete it")'); pg.wait_for_timeout(500)
    print('deleted from window: form open', pg.locator('.obs-form').count(), '|', len(deletes()), 'deletes |', titles())
    # A plain tap still opens.
    tap('.obs-title:text-is("Sealant at storefront")'); print('plain tap opens:', pg.locator('.obs-form').count()); tap('.obs-form .actions button.link')
    # Made with no signal, then deleted: nothing sent, nothing waiting.
    ctx.set_offline(True); pg.wait_for_timeout(200)
    tap('button:has-text("New observation")'); pg.fill('.obs-form label:has-text("What was seen") input','Made offline'); tap('.obs-form button:has-text("Keep it")'); pg.wait_for_timeout(500)
    tap('.obs-title:text-is("Made offline")'); tap('.obs-delete-btn'); tap('.obs-delete button:has-text("Delete it")'); pg.wait_for_timeout(500)
    waiting=pg.evaluate("""() => new Promise((ok) => { const r = indexedDB.open('cazen'); r.onsuccess = () => { const t = r.result.transaction('outbox').objectStore('outbox').getAll(); t.onsuccess = () => ok(t.result.map((q) => q.job.kind)) }; r.onerror = () => ok('?') })""")
    print('offline one deleted:', titles(), '| waiting in outbox', waiting)
    # One the server has, with no signal: refused, kept.
    menu_on('Sealant at storefront'); tap('.obs-menu button:has-text("Delete")'); tap('.obs-delete button:has-text("Delete it")'); pg.wait_for_timeout(400)
    print('server one offline:', pg.locator('.obs-delete .notice').all_inner_texts(), '| still listed', 'Sealant at storefront' in titles())
    ctx.set_offline(False); pg.wait_for_timeout(1500)
    print('after reconnect, observations sent:', [r.get('title') for r in sent], '| deletes', len(deletes()), '| errors:', errs); b.close()
