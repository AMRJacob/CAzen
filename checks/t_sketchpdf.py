"""Field report (12/1): the page's sketch is offered in the photographs behind the report — unticked — and prints
when chosen."""
from common import *
import io, math
from PIL import Image
im=Image.new('RGB',(800,600),'#6b7f6a'); b_=io.BytesIO(); im.save(b_,'JPEG'); JPG=b_.getvalue()
V='eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1'; PAD='dddddddd-dddd-4ddd-8ddd-ddddddddddd1'; day=time.strftime('%Y-%m-%d')
PH=f'r2:{PROJ}/CAzen/09 Field Reports/Photos/Site visit 20261130-140951 m9v.jpg'
visit={'id':V,'project_id':PROJ,'kind':'visit','visited_on':day,'visited_at':'10:00:00','title':'Walk','weather':None,'location':None,'notes':'1. Site\n  a. Cleared.','names':None,'photos':[PH],'photo_labels':{PH:'North wall'},'cover_photo':None,'pad_id':PAD,'issued_id':None,'widgets':{},'created_at':f'{day}T12:00:00Z'}
pad={'id':PAD,'project_id':PROJ,'kind':'visit','title':None,'noted_on':day,'pages':1,'rule':'lines','rule_ink':40,'contrast':False,'issued_id':None,'created_at':f'{day}T12:00:00Z','updated_at':f'{day}T12:00:00Z'}
pts=[[0.1+0.6*k/40,0.3+0.2*math.sin(k/4)] for k in range(41)]
marks=[{'id':'m1','pad_id':PAD,'project_id':PROJ,'page':0,'kind':'ink','geometry':{'points':pts},'style':{'colour':'#c8102e','width':0.006},'body':None,'created_at':f'{day}T12:00:00Z'},
       {'id':'m2','pad_id':PAD,'project_id':PROJ,'page':0,'kind':'text','geometry':{'x':0.15,'y':0.55,'w':0.5},'style':{'size':0.04},'body':'Curb by the north wall','created_at':f'{day}T12:00:01Z'}]
extra={'site_visits':[visit],'observations':[],'observation_types':[],'note_pads':[pad],'pad_marks':marks,'project_people':[],'issued_forms':[]}
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); ctx=b.new_context(viewport={'width':1440,'height':1000},accept_downloads=True); install(ctx,extra); signed_in(ctx)
    ctx.route(re.compile(r'.*/functions/v1/files.*'), lambda r: r.fulfill(status=200,content_type='application/json',body=json.dumps({'url':'https://stand-in.supabase.co/blob/a.jpg','key':'k','configured':True})))
    ctx.route(re.compile(r'.*/blob/.*'), lambda r: r.fulfill(status=200,content_type='image/jpeg',body=JPG))
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.click('td.p-name'); pg.wait_for_timeout(300)
    pg.goto(BASE+'#/field-notes/reports'); pg.wait_for_selector('.nb-toc button'); pg.click('.nb-toc li > button'); pg.wait_for_selector('.nb-page')
    pg.click('button:has-text("Make the field report")'); pg.wait_for_selector('.psheet',timeout=20000)
    pg.check('.psheet-on input'); pg.wait_for_timeout(1500)
    print('in the table:',pg.locator('.psheet-cell').count(),'| left out (to add):',pg.locator('.psheet-out').count())
    pg.locator('.psheet-out').first.click(); pg.wait_for_timeout(800)
    print('after choosing the sketch — in the table:',pg.locator('.psheet-cell').count())
    pg.locator('.psheet').screenshot(path='sketch_sheet.png')
    with pg.expect_download(timeout=40000) as d: pg.click('button:has-text("Issue & download")')
    import fitz
    doc=fitz.open(d.value.path()); print('pages:',len(doc),'| images on the photo pages:',sum(len(x.get_images()) for x in doc),'| captions:',[l for l in doc[-1].get_text().split('\n') if 'Sketch' in l or 'North wall' in l])
    doc[-1].get_pixmap(dpi=70).save('sketch_page.png')
    print('errors:',errs); b.close()
