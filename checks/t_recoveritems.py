"""Recover lost items (12/2, Devil's Den): stray punch photos grouped by the title in their names and the time taken;
each ticked group becomes an item on the open punch list with its photos."""
import sys; sys.argv=sys.argv[:1]
exec(open('t_punch.py').read().split('\nwith sync_playwright')[0])
import io
from PIL import Image
im=Image.new('RGB',(400,300),'#5a7'); b_=io.BytesIO(); im.save(b_,'JPEG'); JPG=b_.getvalue()
A='aaaaaaaa-0000-4000-8000-000000000001'
state['visits']=[{'id':A,'project_id':PROJ,'kind':'punch','visited_on':'2026-12-02','title':'Cabin 12','widgets':{},'created_by':UID,'created_at':'2026-12-02T10:00:00Z','updated_at':'2026-12-02T10:00:00Z'}]
state['obs']=[]
D=f'{PROJ}/CAzen/09 Field Reports/Photos/'
KEYS=[D+'Paint touch up 20261202-101500 abc.jpg',D+'Paint touch up 20261202-101530 (2) abd.jpg',D+'Punch item 20261202-102000 xyz.jpg',
      D+'Punch item 20261202-104500 xy2.jpg',D+'Cracked tile at shower 20261202-110000 q1w.jpg']
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); ctx=b.new_context(viewport={'width':1300,'height':950}); install(ctx,extra); signed_in(ctx)
    def files(r):
        body=json.loads(r.request.post_data or '{}')
        if body.get('action')=='list': return r.fulfill(status=200,content_type='application/json',body=json.dumps({'files':[{'key':k,'size':1000,'modified':'2026-12-02T18:30:00Z'} for k in KEYS]}))
        r.fulfill(status=200,content_type='application/json',body=json.dumps({'url':'https://stand-in.supabase.co/blob/a.jpg','key':'k','configured':True}))
    ctx.route(re.compile(r'.*/functions/v1/files.*'), files)
    ctx.route(re.compile(r'.*/blob/.*'), lambda r: r.fulfill(status=200,content_type='image/jpeg',body=JPG))
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.locator('td.p-name, .p-card').first.click(); pg.wait_for_timeout(400)
    pg.goto(BASE+'#/field-notes/punch'); pg.wait_for_selector('.pb-list'); pg.locator('.pb-list:has-text("Cabin 12")').click(); pg.wait_for_selector('.pb-page'); pg.wait_for_timeout(400)
    pg.locator('.pb-paper').click(button='right',position={'x':20,'y':300}); pg.wait_for_selector('.obs-menu')
    pg.click('.obs-menu button:has-text("Recover lost items")'); pg.wait_for_selector('.ri-row'); pg.wait_for_timeout(600)
    print('groups:',[t.replace('\n',' ') for t in pg.locator('.ri-text').all_inner_texts()],'| thumbs:',pg.locator('.ri-pics img').count())
    pg.click('.take-card .actions button:has-text("Tick all")'); pg.click('.take-card .actions .primary'); pg.wait_for_timeout(1500)
    print('items on page:',pg.locator('.pb-item-t').all_inner_texts())
    print('saved:',[(o['title'],len(o['photos']),o['visit_id']==A,o['observed_on']) for o in state['obs']])
    print('errors:',errs); b.close()
