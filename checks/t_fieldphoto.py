"""Photos from field reports onto an observation, later (Jacob, 12/1): opened from the Observations list, "From field
reports…" lists field-notes pages with photos, opens on the page it was made on, and copies the chosen ones in."""
from common import *
import json, re
jp=open('/tmp/ph1.jpg','rb').read()
V=[{'id':'v1','project_id':PROJ,'kind':'visit','visited_on':'2026-11-28','visited_at':None,'title':'Roof walk','weather':None,'notes':'','names':'','photos':['r2:p/ph1.jpg','r2:p/ph2.jpg'],'photo_labels':{'r2:p/ph1.jpg':'Flashing at parapet','r2:p/ph2.jpg':'Drain'},'cover_photo':None,'pad_id':None,'issued_id':None,'created_at':'2026-11-28T15:00:00Z'},
   {'id':'v2','project_id':PROJ,'kind':'visit','visited_on':'2026-11-29','visited_at':None,'title':'Interiors','weather':None,'notes':'','names':'','photos':['r2:p/ph2.jpg'],'photo_labels':{},'cover_photo':None,'pad_id':None,'issued_id':None,'created_at':'2026-11-29T15:00:00Z'}]
O={'id':'00000000-0000-4000-8000-000000000001','project_id':PROJ,'set_id':None,'number':1,'ref':1,'type_id':None,'sheet_id':None,'revision_id':None,'region':None,'title':'Parapet flashing loose','detail':None,'status':'open','trade':None,'area':None,'observed_on':'2026-11-28','due_on':None,'photos':[],'created_by':UID,'created_at':'2026-11-28T15:00:00Z','updated_at':'2026-11-28T15:00:00Z','visit_id':'v1','also_on':[],'on_punch':False,'room':None,'tags':[]}
patches=[]; puts=[]; vpatches=[]
def patch(r): patches.append(json.loads(r.post_data)); return []
def vpatch(r): vpatches.append((re.search(r'id=eq\.([\w-]+)',r.url).group(1),json.loads(r.post_data))); return []
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); ctx=b.new_context(viewport={'width':1366,'height':900})
    install(ctx,{'site_visits':lambda r: V if 'kind=eq.visit' in r.url or 'kind' not in r.url else [],'observations':[O],'observation_types':[],'observation_tags':[],'PATCH:observations':patch,'PATCH:site_visits':vpatch,'note_pads':[],'pad_marks':[],'project_people':[]}); signed_in(ctx)
    def files(route):
        body=route.request.post_data or ''
        if '"put"' in body or 'upload' in body: puts.append(body[:200])
        route.fulfill(status=200,content_type='application/json',body=json.dumps({'url':'https://stand-in.supabase.co/blob/x.jpg','configured':True}))
    ctx.route(re.compile(r'.*/functions/v1/files.*'),files)
    ctx.route(re.compile(r'.*/blob/.*'),lambda r: r.fulfill(status=200,content_type='image/jpeg',body=jp) if r.request.method=='GET' else r.fulfill(status=200,body=''))
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.locator('td.p-name, .p-card').first.click(); pg.wait_for_timeout(400)
    pg.goto(BASE+'#/field-notes/observations'); pg.wait_for_selector('.obs-title'); pg.click('.obs-title:text-is("Parapet flashing loose")'); pg.wait_for_selector('.obs-quads')
    print('button:', pg.locator('.obs-from-field').inner_text(), '| page-photos button (not opened from a page):', pg.locator('.obs-from-page').count())
    pg.click('.obs-from-field'); pg.wait_for_selector('.fpp-page'); pg.wait_for_timeout(500)
    print('pages:', pg.locator('.fpp-page option').all_inner_texts(), '| opens on:', pg.locator('.fpp-page').input_value())
    print('photos:', pg.locator('.ppp-label').all_inner_texts(), '| drawn:', pg.locator('.ppp-pic img').count())
    print('remove option:', pg.locator('.ppp-off').inner_text(), '| ticked to start:', pg.locator('.ppp-off input').is_checked())
    pg.locator('.ppp-tile:has-text("Flashing at parapet")').click(); pg.check('.ppp-off input'); pg.click('.ppp .actions .primary'); pg.wait_for_timeout(1200)
    print('taken off the page:', [(i,v.get('photos'),v.get('photo_labels')) for i,v in vpatches])
    print('on the observation:', pg.locator('.obs-quad-photos .photo img, .obs-quad-photos .photo').count()-1, '| notes:', pg.locator('.obs-quad-notes textarea').input_value())
    pg.click('.obs-form .actions .primary'); pg.wait_for_timeout(1500)
    ph=[p_.get('photos') for p_ in patches if 'photos' in p_]
    print('saved photos:', ph[-1:], '| a copy, not the page’s file:', bool(ph) and 'r2:p/ph1.jpg' not in ph[-1])
    print('errors:', errs); b.close()
