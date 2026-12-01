"""Field report (12/1): a page's observations print under the notes as ribbons — heading OBSERVATIONS, each with its
number, room, title, notes, status, trade and tags, photos — and are no longer listed as lines in the notes nor
added to the photo table. With FR_LAYOUT the firm's own layout."""
from common import *
import io, os
from PIL import Image
im=Image.new('RGB',(1200,900),'#6b7f6a'); b_=io.BytesIO(); im.save(b_,'JPEG'); JPG=b_.getvalue()
V='eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1'
day=time.strftime('%Y-%m-%d')
visit={'id':V,'project_id':PROJ,'kind':'visit','visited_on':day,'visited_at':'10:00:00','title':'OAC walk','weather':'Clear','location':None,'notes':'1. Site\n  a. Cleared.\n2. Meeting\n  a. Schedule reviewed.','names':('\n'.join(f'Person {k} | Company {k} | p{k}@x.com' for k in range(int(os.environ.get('NAMES','0')))) or None),'photos':[],'photo_labels':{},'cover_photo':None,'pad_id':None,'issued_id':None,'widgets':{},'created_at':f'{day}T12:00:00Z'}
def ob(n,t,**k):
    o={'id':f'00000000-0000-4000-8000-0000000000{n:02d}','project_id':PROJ,'set_id':None,'number':n,'ref':n,'type_id':None,'sheet_id':None,'revision_id':None,'region':None,'title':t,'detail':None,'status':'open','trade':None,'area':None,'observed_on':day,'due_on':None,'photos':[],'created_by':UID,'created_at':f'{day}T12:0{n}:00Z','updated_at':f'{day}T12:0{n}:00Z','visit_id':V,'also_on':[],'on_punch':False,'room':None,'tags':[]}
    o.update(k); return o
N=int(os.environ.get('N','3'))
OBS=[ob(1,'Storefront sealant gap',room='Lobby',trade='Glazing',tags=['Non-conforming'],detail='At the north jamb.',photos=['r2:p/a.jpg']),
     ob(2,'Ceiling tile stained',room='Corridor 1',status='closed'),ob(3,'Door closer adjust',room='Room 104',trade='Doors / Hardware',status='in_progress')]
OBS+= [ob(10+k,f'Extra item {k}',room='Room 2%02d'%k,detail='Long note. '*20) for k in range(max(0,N-3))]
extra={'site_visits':[visit],'observations':OBS,'observation_types':[],'note_pads':[],'pad_marks':[],'project_people':[],'issued_forms':[],
       **({'doc_templates':[{'kind':'field_report','settings':json.load(open(os.environ['FR_LAYOUT']))}]} if os.environ.get('FR_LAYOUT') else {})}
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); ctx=b.new_context(viewport={'width':1440,'height':1000},accept_downloads=True); install(ctx,extra); signed_in(ctx)
    ctx.route(re.compile(r'.*/functions/v1/files.*'), lambda r: r.fulfill(status=200,content_type='application/json',body=json.dumps({'url':'https://stand-in.supabase.co/blob/a.jpg','key':'k','configured':True})))
    ctx.route(re.compile(r'.*/blob/.*'), lambda r: r.fulfill(status=200,content_type='image/jpeg',body=JPG))
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.click('td.p-name'); pg.wait_for_timeout(300)
    pg.goto(BASE+'#/field-notes/reports'); pg.wait_for_selector('.nb-toc button'); pg.click('.nb-toc li > button'); pg.wait_for_selector('.nb-page')
    pg.click('button:has-text("Make the field report")'); pg.wait_for_timeout(3000)
    vals=pg.locator('textarea').evaluate_all('e=>e.map(x=>x.value)')
    print('notes in the form mention observations:',any('Observations recorded' in v for v in vals),'| photo table offers:',pg.locator('.psheet .ps-item, .psheet img').count())
    with pg.expect_download(timeout=40000) as d: pg.click('button:has-text("Issue & download")')
    import fitz
    doc=fitz.open(d.value.path()); text='\n'.join(pg_.get_text() for pg_ in doc)
    print('pages:',len(doc),'| images:',sum(len(pg_.get_images()) for pg_ in doc))
    t=[l for l in text.split('\n') if l.strip()]
    i=t.index('OBSERVATIONS') if 'OBSERVATIONS' in t else -1
    print('after the notes:',t[max(0,i-3):i+16])
    blocks=doc[0].get_text('blocks')
    def top(t): return next((round(b[1]) for b in blocks if b[4].strip().startswith(t)),None)
    print('first page: last name at',top('Person %d'%(int(os.environ.get('NAMES','1'))-1)) if os.environ.get('NAMES') else '-','| disclaimer at',top('This confirms'),'| body starts at',top('1.'))
    doc[0].get_pixmap(dpi=90).save('frobs.png'); (doc[-1].get_pixmap(dpi=90).save('frobs_last.png') if len(doc)>1 else None)
    print('errors:',errs); b.close()
