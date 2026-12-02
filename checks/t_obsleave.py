"""A new observation on a field report is not lost to a click outside it (12/2); leaving with something typed asks first;
the other photo sources are small buttons; Recover is in the field-report photo picker."""
from common import *
import json, io, re
from PIL import Image, ImageDraw
def png(c):
    im=Image.new('RGB',(800,600),c); b=io.BytesIO(); im.save(b,'PNG'); return b.getvalue()
A,B='p/a.jpg','p/b.jpg'
V={'id':'cccccccc-cccc-4ccc-8ccc-ccccccccc001','project_id':PROJ,'kind':'visit','visited_on':'2026-11-18','visited_at':'15:00:00','title':'Walk','weather':'x','names':None,'notes':'1. A\n  a. x',
   'photos':[A,B],'photo_labels':{A:'Cracked lintel north wall',B:'Flashing gap at parapet'},'pad_id':None,'issued_id':None,'location':None,'widgets':{},'created_at':'2026-11-18T15:00:00Z'}
PAD={'id':'dddddddd-0000-4000-8000-00000000000d','project_id':PROJ,'kind':'field_report','title':'photo:'+B,'noted_on':'2026-11-18','pages':1,'rule':'blank','rule_ink':40,'contrast':False,'issued_id':None,'created_by':UID,'created_at':'2026-11-18T15:00:00Z','updated_at':'2026-11-18T15:00:00Z'}
MARKS=[{'id':'m1','pad_id':PAD['id'],'project_id':PROJ,'page':1,'kind':'text','geometry':{'x':0,'y':0,'w':1,'h':0.75},'style':{'image':B},'body':'','created_by':UID,'created_at':'2026-11-18T15:00:00Z'},
       {'id':'m2','pad_id':PAD['id'],'project_id':PROJ,'page':1,'kind':'ink','geometry':{'points':[[0.1,0.1,0.5],[0.5,0.4,0.5],[0.9,0.7,0.5]]},'style':{'color':'#d00000','width':0.02,'nib':'pen'},'body':None,'created_by':UID,'created_at':'2026-11-18T15:00:00Z'}]
obs=[]; patches=[]
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':1440,'height':900})
    def post(r):
        row=json.loads(r.post_data); row=row[0] if isinstance(row,list) else row; obs.append(row); return row
    def vpatch(r):
        body=json.loads(r.post_data); patches.append(body); V.update(body); return [V]
    install(ctx,{'site_visits':lambda r:[V],'PATCH:site_visits':vpatch,'note_pads':lambda r:[PAD],'pad_marks':lambda r:MARKS,'observations':lambda r:obs,'POST:observations':post,'observation_types':[],'project_people':[],'notebook_layouts':lambda r:None}); signed_in(ctx)
    ctx.route(re.compile(r'.*/a\.jpg.*'), lambda r: r.fulfill(status=200, content_type='image/png', body=png('#88a')))
    ctx.route(re.compile(r'.*/b\.jpg.*'), lambda r: r.fulfill(status=200, content_type='image/png', body=png('#8a8')))
    uploads=[]; ctx.route(re.compile(r'.*/(storage|r2|upload|object).*'), lambda r: (uploads.append(r.request.url), r.fulfill(status=200, body='{}'))[1] if r.request.method in ('PUT','POST') else r.fallback())
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.locator('td.p-name, .p-card').first.click(); pg.wait_for_timeout(500)
    pg.goto(BASE+'#/field-notes/reports'); pg.wait_for_selector('.nb-toc li'); pg.click('.nb-toc li button'); pg.wait_for_selector('.nb-cell'); pg.wait_for_timeout(1000)
    pg.click('.nb-z-seen button:has-text("New observation")'); pg.wait_for_selector('.obs-form')
    pg.locator('.obs-form input[placeholder^="What was seen"]').fill('Cracked lintel at north wall')
    pg.mouse.click(30, 450); pg.wait_for_timeout(400)
    print('click outside: still open:', pg.locator('.obs-form').count()==1, '| words kept:', pg.locator('.obs-form input[placeholder^="What was seen"]').input_value())
    print('photo sources:', [t.strip() for t in pg.locator('.obs-photo-from button').all_inner_texts()], '| recover in the form:', pg.locator('.obs-form .obs-recover').count())
    pg.locator('.obs-photo-from').screenshot(path='obs_sources.png')
    pg.click('.obs-from-field'); pg.wait_for_selector('.fpp-recover', timeout=10000); print('in the field-report picker:', pg.locator('.fpp-recover').inner_text())
    pg.click('.fpp-recover'); pg.wait_for_timeout(800); print('recover opens:', pg.locator('[aria-label*="ecover"], .recover').count()>0)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    print('Escape does not close the page under it:', pg.locator('.obs-form').count()==1)
    pg.locator('[aria-label="Recover photos"] button:has-text("Close")').click(); pg.wait_for_timeout(300)
    pg.screenshot(path='/tmp/obsleave.png'); print('form there after recover closed:', pg.locator('.obs-form').count())
    asked=[]
    pg.once('dialog', lambda d: (asked.append(d.message), d.dismiss()))
    pg.locator('.obs-form .actions button:has-text("Cancel")').click(); pg.wait_for_timeout(400)
    print('Cancel asks first:', asked, '| still open after saying no:', pg.locator('.obs-form').count()==1)
    pg.once('dialog', lambda d: d.accept())
    pg.locator('.obs-form .actions button:has-text("Cancel")').click(); pg.wait_for_timeout(400)
    print('after saying yes: closed:', pg.locator('.obs-form').count()==0, '| errors:', errs)
    b.close()
