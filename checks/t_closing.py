"""Field report closing line (12/1): after the Observations, "END OF MEETING NOTES - SEE ATTACHMENT FOR DOCUMENTATION PHOTOGRAPHS", then the photo pages with their captions."""
from common import *
import io
from PIL import Image
def jpg(c): im=Image.new('RGB',(1200,900),c); b_=io.BytesIO(); im.save(b_,'JPEG'); return b_.getvalue()
J={'a':jpg('#6b7f6a'),'b':jpg('#8a3b2c'),'c':jpg('#2f3a52')}
V='eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1'; day=time.strftime('%Y-%m-%d')
visit={'id':V,'project_id':PROJ,'kind':'visit','visited_on':day,'visited_at':'10:00:00','title':'Walk','weather':None,'location':None,'notes':'1. Site\n  a. Cleared.','names':None,'photos':['r2:p/c.jpg'],'photo_labels':{'r2:p/c.jpg':'East wall'},'cover_photo':None,'pad_id':None,'issued_id':None,'widgets':{},'created_at':f'{day}T12:00:00Z'}
O={'id':'00000000-0000-4000-8000-000000000001','project_id':PROJ,'set_id':None,'number':1,'ref':1,'type_id':None,'sheet_id':None,'revision_id':None,'region':None,'title':'New ramps being poured ASAP','detail':'Discuss.','status':'open','trade':None,'area':None,'observed_on':day,'due_on':None,'photos':['r2:p/a.jpg','r2:p/b.jpg','r2:p/c.jpg'],'created_by':UID,'created_at':f'{day}T12:00:00Z','updated_at':f'{day}T12:00:00Z','visit_id':V,'also_on':[],'on_punch':False,'room':'Marina boat ramp','tags':[]}
extra={'site_visits':[visit],'observations':[O],'observation_types':[],'note_pads':[],'pad_marks':[],'project_people':[],'issued_forms':[]}
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); ctx=b.new_context(viewport={'width':1440,'height':1000},accept_downloads=True); install(ctx,extra); signed_in(ctx)
    def files(r):
        body=json.loads(r.request.post_data or '{}'); m=re.search(r'([abc])\.jpg',body.get('key') or ''); k=m.group(1) if m else 'a'
        r.fulfill(status=200,content_type='application/json',body=json.dumps({'url':f'https://stand-in.supabase.co/blob/{k}.jpg','key':'k','configured':True}))
    ctx.route(re.compile(r'.*/functions/v1/files.*'), files)
    ctx.route(re.compile(r'.*/blob/.*'), lambda r: r.fulfill(status=200,content_type='image/jpeg',body=J.get((r.request.url.split('/')[-1] or 'a')[:1],J['a'])))
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.click('td.p-name'); pg.wait_for_timeout(300)
    pg.goto(BASE+'#/field-notes/reports'); pg.wait_for_selector('.nb-toc button'); pg.click('.nb-toc li > button'); pg.wait_for_selector('.nb-page')
    pg.click('button:has-text("Make the field report")'); pg.wait_for_selector('.ir-obs'); pg.wait_for_timeout(1500)
    pg.locator('.psheet-on input').check(); pg.wait_for_timeout(2500)
    with pg.expect_download(timeout=40000) as d: pg.click('button:has-text("Issue & download")')
    import fitz
    doc=fitz.open(d.value.path()); pg1=doc[0]
    txt=''.join(p_.get_text() for p_ in doc)
    i_obs=txt.find('OBSERVATIONS'); i_end=txt.find('END OF MEETING NOTES - SEE ATTACHMENT FOR DOCUMENTATION PHOTOGRAPHS'); i_cap=txt.upper().find('EAST WALL')
    print('file:', d.value.suggested_filename); print('order: observations at',i_obs,'| closing at',i_end,'| photo page caption at',i_cap,'| closing after observations and before photos:', 0<=i_obs<i_end<i_cap, '| old wording gone:', 'SEE ATTACHMENT FOR PHOTOGRAPHS' not in txt)
    doc[0].get_pixmap(dpi=80).save('closing_pdf.png')
    print('errors:',errs); b.close()
