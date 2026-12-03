"""Several punch lists chosen with Shift- and Ctrl-click and exported together (12/3): one PDF, or separate PDFs in a .zip."""
""": the third book is Punch List — dated lists, items added fast (room, what, Enter), under
headings by the sort; the observation window as four parts with title suggestions, tags and a For row; a punch list
exported on the field report's title block as ribbons, photos hideable in the preview. "phone" for a phone."""
from common import *
from t_fix import extra as sheets, S1, R1
import json, sys, io, re, os
PH=len(sys.argv)>1 and sys.argv[1]=='phone'
pdf=open('sheet.pdf','rb').read(); jp={k:open(f'/tmp/{k}.jpg','rb').read() for k in ('ph1','ph2')}
TYPES=[{'id':'t-nc','firm_id':FIRM,'code':'N','name':'Non-conforming','position':0,'is_punch':False}]
def ob(n,title,**k):
    c=f'2026-11-2{n}T15:00:00Z'
    o={'id':f'00000000-0000-4000-8000-0000000000{n:02d}','project_id':PROJ,'set_id':None,'number':n,'ref':n,'type_id':None,'sheet_id':None,'revision_id':None,'region':None,'title':title,'detail':None,'status':'open','trade':None,'area':None,'observed_on':c[:10],'due_on':None,'photos':[],'created_by':UID,'created_at':c,'updated_at':c,'visit_id':None,'also_on':[],'on_punch':False,'room':None,'tags':[]}
    o.update(k); return o
OBS=[ob(1,'Paint touch-up at door frame',trade='Paint',room='Room 104',photos=['r2:p/ph1.jpg','r2:p/ph2.jpg'],photo_labels={'r2:p/ph1.jpg':'Latch side scuff'},sheet_id=S1,revision_id=R1,region={'x':0.5,'y':0.5},detail='Scuffed at the latch side.\nDiscussed with: Bo',tags=['Owner item'],area='Bldg A'),
     ob(2,'Door closer adjust',trade='Doors / Hardware',type_id='t-nc')]
state={'obs':list(OBS),'visits':[],'sent':[],'patches':[]}
def get_obs(r): return state['obs']
def post_obs(r):
    rows=json.loads(r.post_data); rows=rows if isinstance(rows,list) else [rows]
    for x in rows:
        state['sent'].append(x); state['obs']=[o for o in state['obs'] if o['id']!=x['id']]+[{**x,'ref':len(state['obs'])+1}]
    return []
def patch_obs(r):
    p=json.loads(r.post_data); i=re.search(r'id=eq\.([0-9a-f-]+)',r.url).group(1); state['patches'].append((i,p))
    state['obs']=[{**o,**p} if o['id']==i else o for o in state['obs']]; return []
def get_visits(r):
    k=re.search(r'kind=eq\.(\w+)',r.url); return [v for v in state['visits'] if not k or v['kind']==k.group(1)]
def post_visits(r):
    rows=json.loads(r.post_data); rows=rows if isinstance(rows,list) else [rows]
    for x in rows: state['visits']=[v for v in state['visits'] if v['id']!=x['id']]+[x]
    return []
def patch_visits(r):
    p_=json.loads(r.post_data); i=re.search(r'id=eq\.([0-9a-f-]+)',r.url).group(1)
    state['visits']=[{**v,**p_} if v['id']==i else v for v in state['visits']]; return []
extra=dict(sheets); extra.update({'observations':get_obs,'POST:observations':post_obs,'PATCH:observations':patch_obs,'observation_types':TYPES,
  'site_visits':get_visits,'POST:site_visits':post_visits,'PATCH:site_visits':patch_visits,'note_pads':[],'pad_marks':[],'project_people':[],'observation_tags':[],'doc_templates':(lambda r: [{'kind':'field_report','settings':json.load(open(os.environ['FR_LAYOUT']))}]) if os.environ.get('FR_LAYOUT') else []})
def files(route):
    body=route.request.post_data or ''
    name='ph1.jpg' if 'ph1' in body else 'ph2.jpg' if 'ph2' in body else 'sheet.pdf'
    route.fulfill(status=200,content_type='application/json',body=json.dumps({'url':f'https://stand-in.supabase.co/blob/{name}','configured':True,'bytes':0,'objects':0,'by_project':{}}))
def blob(route):
    n=route.request.url.rsplit('/',1)[1]
    if n.endswith('.jpg'): return route.fulfill(status=200,content_type='image/jpeg',body=jp[n[:-4]])
    route.fulfill(status=200,content_type='application/pdf',body=pdf)
from t_touch import pad as PAD0
posts=[]; marklog=[]
def mpost(r):
    row=json.loads(r.post_data); row=row[0] if isinstance(row,list) else row; posts.append(row); return [row] if 'pgrst.object' not in (r.headers.get('accept') or '') else row
store={'pads':[],'marks':[]}
def newpad(r):
    row=json.loads(r.post_data); row=row[0] if isinstance(row,list) else row; row=dict(PAD0,**row); row.setdefault('id','pad-'+str(len(store['pads']))); store['pads'].append(row); return row
def getmarks(r):
    marklog.append(r.url); return [m for m in store['marks'] if m['pad_id'] in r.url]
extra.update({'note_pads':lambda r: store['pads'],'POST:note_pads':newpad,'pad_marks':getmarks,'POST:pad_marks':mpost,'PATCH:note_pads':lambda r: []})
L=[{'id':f'eeeeeeee-eeee-4eee-8eee-eeeeeeeee10{i}','project_id':PROJ,'kind':'punch','visited_on':f'2026-12-0{i}','visited_at':None,'title':t,'weather':None,'location':None,'notes':None,'names':None,'photos':[],'photo_labels':{},'cover_photo':None,'pad_id':None,'issued_id':None,'widgets':{},'created_at':f'2026-12-0{i}T12:00:00Z'} for i,t in [(1,'Level 1 walk'),(2,'Level 2 walk'),(3,'Roof walk')]]
extra['site_visits']=lambda r: L
def ob2(n,title,lst,**k):
    o=ob(n,title,**k); o['visit_id']=lst['id']; o['on_punch']=True; o['also_on']=[]; return o
state['obs']=[ob2(11,'Paint touch-up at door frame',L[0],room='Room 104',photos=['r2:p/ph1.jpg']),ob2(12,'Door closer adjust',L[0],room='Room 105'),ob2(13,'Ceiling tile stained',L[1],room='Room 210'),ob2(14,'Flashing loose',L[2],room='Roof',photos=['r2:p/ph2.jpg'])]
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); ctx=b.new_context(accept_downloads=True,viewport={'width':1300,'height':900})
    install(ctx,extra); signed_in(ctx)
    ctx.route(re.compile(r'.*/functions/v1/files.*'),files); ctx.route(re.compile(r'.*/blob/.*'),blob)
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.locator('td.p-name, .p-card').first.click(); pg.wait_for_timeout(500)
    pg.goto(BASE+'#/field-notes/punch'); pg.wait_for_selector('.pb-lists'); pg.wait_for_timeout(500)
    rows=pg.locator('.pb-lists .pb-list')
    print('lists:', [t.replace('\n',' ') for t in rows.all_inner_texts()])
    rows.nth(0).click(modifiers=['Control']); rows.nth(2).click(modifiers=['Shift']); pg.wait_for_timeout(200)
    print('Ctrl-click then Shift-click:', pg.locator('.pb-sel-bar span').first.inner_text(), '| stayed on the contents:', pg.locator('.pb-lists').count()==1)
    rows.nth(1).click(modifiers=['Control']); pg.wait_for_timeout(100); print('Ctrl-click one off:', pg.locator('.pb-sel-bar span').first.inner_text())
    rows.nth(1).click(modifiers=['Control']); pg.wait_for_timeout(100)
    rows.nth(0).click(button='right'); pg.wait_for_timeout(200); print('right-click menu offers:', [t for t in pg.locator('.obs-menu button').all_inner_texts() if 'Export' in t])
    pg.locator('.obs-menu button:has-text("Export these")').click(); pg.wait_for_selector('.pbx'); pg.wait_for_timeout(1500)
    print('window lists:', [t for t in pg.locator('.pbx-lists li').all_inner_texts()])
    pg.screenshot(path='punch_batch.png')
    with pg.expect_download(timeout=90000) as d: pg.click('.pbx .actions .primary')
    import pypdf
    r=pypdf.PdfReader(d.value.path()); txt='\n'.join(q.extract_text() for q in r.pages)
    print('one PDF:', d.value.suggested_filename, '|', len(r.pages), 'pages | has each list:', [t for t in ['Level 1 walk','Level 2 walk','Roof walk','Paint touch-up','Flashing loose'] if t.upper() in txt.upper()])
    pg.wait_for_timeout(500); print('said:', pg.locator('.pbx .notice').inner_text())
    pg.check('.pbx-how input >> nth=2')
    with pg.expect_download(timeout=90000) as d2: pg.click('.pbx .actions .primary')
    import zipfile
    z=zipfile.ZipFile(d2.value.path()); print('zip:', d2.value.suggested_filename, '|', z.namelist(), '| test:', z.testzip())
    print('errors:', errs); b.close()
