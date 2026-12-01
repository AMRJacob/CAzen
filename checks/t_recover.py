"""Recover photos (12/1): photos stored for the project that no page, observation or sketch shows, listed on a
page's Documentation photos (Recover…), and put back on the page."""
from common import *
import io
from PIL import Image
im=Image.new('RGB',(800,600),'#8a3b2c'); b_=io.BytesIO(); im.save(b_,'JPEG'); JPG=b_.getvalue()
V='eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1'; day=time.strftime('%Y-%m-%d')
D=f'{PROJ}/CAzen/09 Field Reports/Photos/'
ON=D+'Site visit 20261130-140951 m9v.jpg'; OBSP=D+'Observation 20261201-113113 6ud.jpg'; LOST=D+'Site visit 20261130-142233 (9) zz1.jpg'; LOST2=D+'Site visit 20261130-143101 (16) q7w.jpg'
visit={'id':V,'project_id':PROJ,'kind':'visit','visited_on':day,'visited_at':'10:00:00','title':'Marina','weather':None,'location':None,'notes':'','names':None,'photos':['r2:'+ON],'photo_labels':{},'cover_photo':None,'pad_id':None,'issued_id':None,'widgets':{},'created_at':f'{day}T12:00:00Z'}
O={'id':'00000000-0000-4000-8000-000000000001','project_id':PROJ,'set_id':None,'number':1,'ref':1,'type_id':None,'sheet_id':None,'revision_id':None,'region':None,'title':'Clean beam','detail':None,'status':'open','trade':None,'area':None,'observed_on':day,'due_on':None,'photos':['r2:'+OBSP],'created_by':UID,'created_at':f'{day}T12:00:00Z','updated_at':f'{day}T12:00:00Z','visit_id':V,'also_on':[],'on_punch':False,'room':None,'tags':[]}
patches=[]
def vpatch(r): patches.append(json.loads(r.post_data)); return []
extra={'site_visits':[visit],'observations':[O],'observation_types':[],'note_pads':[],'pad_marks':[],'project_people':[],'PATCH:site_visits':vpatch}
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); ctx=b.new_context(viewport={'width':1440,'height':1000}); install(ctx,extra); signed_in(ctx)
    def files(r):
        body=json.loads(r.request.post_data or '{}')
        if body.get('action')=='list': return r.fulfill(status=200,content_type='application/json',body=json.dumps({'files':[{'key':k,'size':1000,'modified':'2026-11-30T20:00:00Z'} for k in (ON,OBSP,LOST,LOST2,f'{PROJ}/CAzen/02 Drawings/A101.pdf')]}))
        r.fulfill(status=200,content_type='application/json',body=json.dumps({'url':'https://stand-in.supabase.co/blob/a.jpg','key':'k','configured':True}))
    ctx.route(re.compile(r'.*/functions/v1/files.*'), files)
    ctx.route(re.compile(r'.*/blob/.*'), lambda r: r.fulfill(status=200,content_type='image/jpeg',body=JPG))
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.click('td.p-name'); pg.wait_for_timeout(300)
    pg.goto(BASE+'#/field-notes/reports'); pg.wait_for_selector('.nb-toc button'); pg.click('.nb-toc li > button'); pg.wait_for_selector('.nb-page')
    pg.click('.nb-z-photos button:has-text("Recover")'); pg.wait_for_selector('.ppp-tile, .take-card p.muted'); pg.wait_for_timeout(600)
    print('offered:',pg.locator('.ppp-label').all_inner_texts())
    pg.locator('.ppp-tile').first.click(); pg.locator('.ppp-tile').nth(1).click(); pg.click('.take-card .actions .primary'); pg.wait_for_timeout(1200)
    print('page photos now:',[x.split('/')[-1] for x in (patches[-1].get('photos') if patches else [])],'| on the page:',pg.locator('.nb-gallery .nb-shot').count())
    print('errors:',errs); b.close()
