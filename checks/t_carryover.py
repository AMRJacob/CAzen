"""Open observations from earlier visits brought into a field report (Jacob, 12/18): the preview offers the project's open and in-progress ones not already in it (not closed ones); added ones print after the report's own with when each was first observed; the choice is kept with the report; Remove takes one out."""
from common import *
import io
from PIL import Image
def jpg(c): im=Image.new('RGB',(1200,900),c); b_=io.BytesIO(); im.save(b_,'JPEG'); return b_.getvalue()
J={'a':jpg('#6b7f6a'),'b':jpg('#8a3b2c'),'c':jpg('#2f3a52')}
V='eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1'; day=time.strftime('%Y-%m-%d')
visit={'id':V,'project_id':PROJ,'kind':'visit','visited_on':day,'visited_at':'10:00:00','title':'Walk','weather':None,'location':None,'notes':'1. Site\n  a. Cleared.','names':None,'photos':['r2:p/c.jpg'],'photo_labels':{'r2:p/c.jpg':'East wall'},'cover_photo':None,'pad_id':None,'issued_id':None,'widgets':{},'created_at':f'{day}T12:00:00Z'}
O={'id':'00000000-0000-4000-8000-000000000001','project_id':PROJ,'set_id':None,'number':1,'ref':1,'type_id':None,'sheet_id':None,'revision_id':None,'region':None,'title':'New ramps being poured ASAP','detail':'Discuss.','status':'open','trade':None,'area':None,'observed_on':day,'due_on':None,'photos':['r2:p/a.jpg','r2:p/b.jpg','r2:p/c.jpg'],'created_by':UID,'created_at':f'{day}T12:00:00Z','updated_at':f'{day}T12:00:00Z','visit_id':V,'also_on':[],'on_punch':False,'room':'Marina boat ramp','tags':[]}
OLD=dict(O,id='00000000-0000-4000-8000-000000000002',number=2,ref=2,title='Downspout not connected at NE corner',detail='Splash block missing.',observed_on='2026-11-24',visit_id=None,photos=[],room='North elevation',created_at='2026-11-24T12:00:00Z',updated_at='2026-11-24T12:00:00Z')
OLD2=dict(OLD,id='00000000-0000-4000-8000-000000000003',number=3,ref=3,title='Fire caulk missing at rated wall',status='in_progress',observed_on='2026-12-02',room='Corridor 104')
SHUT=dict(OLD,id='00000000-0000-4000-8000-000000000004',number=4,ref=4,title='Gate latch broken',status='closed')
sent=[]
def patch(r): row=json.loads(r.post_data); sent.append(row); visit.update(row); return [visit]
extra={'site_visits':lambda r:[visit],'PATCH:site_visits':patch,'observations':[O,OLD,OLD2,SHUT],'observation_types':[],'note_pads':[],'pad_marks':[],'project_people':[],'issued_forms':[]}
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); ctx=b.new_context(viewport={'width':1440,'height':1000},accept_downloads=True); install(ctx,extra); signed_in(ctx)
    def files(r):
        body=json.loads(r.request.post_data or '{}'); m=re.search(r'([abc])\.jpg',body.get('key') or ''); k=m.group(1) if m else 'a'
        r.fulfill(status=200,content_type='application/json',body=json.dumps({'url':f'https://stand-in.supabase.co/blob/{k}.jpg','key':'k','configured':True}))
    ctx.route(re.compile(r'.*/functions/v1/files.*'), files)
    ctx.route(re.compile(r'.*/blob/.*'), lambda r: r.fulfill(status=200,content_type='image/jpeg',body=J.get((r.request.url.split('/')[-1] or 'a')[:1],J['a'])))
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.add_init_script("try{localStorage.setItem('cazen.visits.widgets','1')}catch(e){}")
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.click('td.p-name'); pg.wait_for_timeout(300)
    pg.goto(BASE+'#/field-notes/reports'); pg.wait_for_selector('.nb-toc button'); pg.click('.nb-toc li > button'); pg.wait_for_selector('.nb-page')
    pg.click('button:has-text("Make the field report")'); pg.wait_for_selector('.ir-obs'); pg.wait_for_timeout(1200)
    print('in the report to begin with:', pg.locator('.ir-obs li .ir-obs-t').all_inner_texts())
    pg.click('button:has-text("Add open observations")'); pg.wait_for_selector('.carry-over')
    print('offered:', pg.locator('.carry-list label').evaluate_all("ls=>ls.map(l=>l.innerText.replace(/\\n/g,' | '))"))
    pg.screenshot(path='carry_picker.png')
    pg.locator('.carry-list label:has-text("Downspout") input').check()
    pg.locator('.carry-over button.primary').click(); pg.wait_for_timeout(400)
    print('in the report now:', pg.locator('.ir-obs li').evaluate_all("ls=>ls.map(l=>l.innerText.replace(/\\n/g,' | '))"))
    pg.wait_for_function("document.querySelector('.ir-progress')===null", timeout=30000); pg.wait_for_timeout(1500)
    saved=[x for x in sent if '_photos' in (x.get('widgets') or {})]
    print('kept with the report:', saved[-1]['widgets']['_photos']['sheet'].get('carried') if saved else None)
    with pg.expect_download(timeout=40000) as d: pg.click('button:has-text("Issue & download")')
    import fitz
    txt=' '.join(' '.join(p_.get_text().split()) for p_ in fitz.open(d.value.path()))
    print('PDF: own one', 'New ramps being poured' in txt, '| carried one', 'Downspout not connected' in txt, '| first observed', 'First observed 11/24/2026.' in txt, '| own first:', txt.find('New ramps') < txt.find('Downspout'), '| not ticked one left out:', 'Fire caulk' not in txt)
    pg.wait_for_timeout(1500)
    if pg.locator('.ir-obs button:has-text("Remove")').count():
        pg.locator('.ir-obs button:has-text("Remove")').click(); pg.wait_for_timeout(300)
        print('Remove: back to', pg.locator('.ir-obs li .ir-obs-t').all_inner_texts())
    print('errors:', errs); b.close()
