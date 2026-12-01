"""Punch list photos have the field documentation's photo tools (Jacob, 12/1): the same viewer, a caption asked for
when one is taken, Draw on it with the sketch pad; captions and drawings print on the punch list.
"""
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
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); ctx=b.new_context(accept_downloads=True,**PHONE)
    install(ctx,extra); signed_in(ctx)
    ctx.route(re.compile(r'.*/functions/v1/files.*'),files); ctx.route(re.compile(r'.*/blob/.*'),blob)
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.locator('td.p-name, .p-card').first.tap(); pg.wait_for_timeout(500)
    pg.goto(BASE+'#/field-notes/punch'); pg.wait_for_selector('.pb-new'); pg.wait_for_timeout(300)
    pg.fill('.pb-new-row input[aria-label=Name]','Walk'); pg.locator('.pb-new-row button.primary').tap(); pg.wait_for_selector('.pb-add'); pg.wait_for_timeout(300)
    # Taking a photo on the punch list: the same viewer asks what it shows.
    pg.fill('.pb-room','Lobby'); pg.locator('.pb-title').fill('Storefront sealant gap')
    pg.locator('.pb-add input[type=file][capture]').set_input_files('/tmp/ph2.jpg'); pg.wait_for_selector('.photo-viewer', timeout=10000); pg.wait_for_timeout(300)
    circle=lambda: (pg.locator('.phone-nav .pn-mark').tap(), pg.wait_for_timeout(350), [t.replace('\n',' ') for t in pg.locator('.phone-nav .pn-bar button').all_inner_texts()])[2]
    print('viewer after taking one: buttons on the screen', pg.locator('.photo-viewer .nb-light-foot button').count(), '| photo info shown:', pg.locator('.photo-viewer .photo-when, .photo-viewer .ph-when').count(), '| asks what it shows:', pg.evaluate("document.activeElement.getAttribute('aria-label')"))
    pg.keyboard.type('North jamb, daylight at head'); pg.screenshot(path='punchphoto_phone_viewer.png')
    pg.keyboard.press('Enter'); pg.wait_for_timeout(300)
    print('closed; caption on the photo:', pg.locator('.pb-with-photo').first.get_attribute('title'))
    pg.locator('.pb-title').press('Enter'); pg.wait_for_timeout(1500)
    # Several brought in from the library: the tools open on the first, › to the next.
    pg.locator('.pb-add input[type=file][multiple]').set_input_files(['/tmp/ph1.jpg','/tmp/ph2.jpg']); pg.wait_for_selector('.photo-viewer', timeout=10000); pg.wait_for_timeout(300)
    idx=lambda: pg.evaluate("(()=>{const i=document.querySelector('.photo-viewer img[data-photo]');return i?i.dataset.photo.slice(-12):null})()")
    print('two uploaded: viewer opens, asks:', pg.evaluate("document.activeElement.getAttribute('aria-label')"), '| ‹ disabled on the first:', pg.locator('.photo-viewer button[aria-label="Previous photograph"]').is_disabled())
    pg.locator('.photo-viewer button[aria-label="Next photograph"]').tap(); pg.wait_for_timeout(200); print('› → last:', pg.locator('.photo-viewer button[aria-label="Next photograph"]').is_disabled())
    print('circle menu over the viewer:', circle()); pg.wait_for_timeout(300); pg.screenshot(path='punchphoto_circle.png'); print('rects:', pg.evaluate("(()=>{const r=e=>{const b=e.getBoundingClientRect();return [Math.round(b.top),Math.round(b.height)]};const n=document.querySelector('.phone-nav');return {nav:r(n),bar:r(n.querySelector('.pn-bar')),btns:[...n.querySelectorAll('.pn-bar button')].map(r),cs:getComputedStyle(n).paddingTop+' '+getComputedStyle(n.querySelector('.pn-bar')).marginTop+' '+getComputedStyle(n).alignItems+' '+getComputedStyle(n).flexDirection}})()"))
    pg.locator('.phone-nav .pn-act:has-text("Done")').tap(); pg.wait_for_timeout(300)
    for _ in range(2): pg.locator('.pb-with-photo button[aria-label="Take this photo off"]').first.tap(); pg.wait_for_timeout(150)
    x=[r for r in state['sent'] if r['title']=='Storefront sealant gap'][0]
    print('sent with captions:', list((x.get('photo_labels') or {}).values()))
    # An existing item with photos: its form's photos open in the same viewer; Draw on it.
    pg.locator('.pb-gear').tap(); pg.locator('.obs-menu button:has-text("Add existing")').tap(); pg.wait_for_selector('.obs-picker')
    pg.locator('.obs-picker-list label:has-text("Paint touch-up at door frame") input').check(); pg.locator('.obs-picker .actions .primary').tap(); pg.wait_for_timeout(1200)
    pg.locator('.pb-item:has-text("Paint touch-up") .pb-item-main').first.tap(); pg.wait_for_selector('.obs-quad-photos .photo-open', timeout=10000); pg.wait_for_timeout(800)
    print('form photo tiles, captions:', pg.locator('.obs-quad-photos .photo-label').all_inner_texts())
    pg.locator('.obs-quad-photos .photo-open').first.tap(); pg.wait_for_selector('.photo-viewer'); pg.wait_for_timeout(500)
    print('same viewer in the form: circle', circle(), '| caption box:', pg.locator('.photo-viewer input').input_value())
    pg.locator('.phone-nav .pn-act:has-text("Draw on it")').tap(); pg.wait_for_selector('.padview'); pg.wait_for_selector('.pad-pic img',timeout=15000); pg.wait_for_timeout(900)
    top_el=pg.evaluate("(()=>{const r=document.querySelector('.pad-pic').getBoundingClientRect();const e=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return e.closest('.padview')?'pad':e.className})()")
    print('the pad is on top of the form:', top_el)
    pg.evaluate("document.querySelector('.padmenu-mark').click()"); pg.wait_for_timeout(450)
    if pg.locator('.padbar-key[aria-label="Draw with a finger"]').count(): pg.locator('.padbar-key[aria-label="Draw with a finger"]').tap()
    bx=pg.locator('.pad-pic').bounding_box(); cdp=ctx.new_cdp_session(pg); cx=bx['x']+bx['width']/2; cy=bx['y']+bx['height']/2
    def send(kind,pts): cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[{'x':x,'y':y,'radiusX':10,'radiusY':10,'force':0.5,'id':i} for (i,x,y) in pts]})
    pg.mouse.click(cx,cy+200); pg.wait_for_timeout(300); n=len(posts); send('touchStart',[(1,cx-60,cy)])
    for i in range(1,14): send('touchMove',[(1,cx-60+i*10,cy+i*3)]); pg.wait_for_timeout(12)
    send('touchEnd',[]); pg.wait_for_timeout(800); print('drawn on it: strokes kept', len([m for m in posts[n:] if m['kind']=='ink']), '| its pad:', [p_['title'] for p_ in store['pads']])
    if pg.locator('.padmenu.open').count()==0: pg.locator('.padmenu-mark').tap(); pg.wait_for_timeout(400)
    store['marks']=posts[:]; pg.locator('.padbar-out').tap(); pg.wait_for_selector('.photo-viewer .nb-light-ink svg',timeout=10000); pg.wait_for_timeout(400)
    print('back in the viewer with the drawing over it:', pg.locator('.photo-viewer .nb-light-ink path').count()>0, '| circle now:', circle())
    pg.screenshot(path='punchphoto_viewer.png')
    pg.locator('.phone-nav .pn-act:has-text("Done")').tap(); pg.wait_for_timeout(300)
    pg.wait_for_timeout(500); pg.locator('.nb-menu-mark').first.tap(); pg.wait_for_timeout(400)
    print('the item page\'s own circle back:', [t.replace('\n',' ') for t in pg.locator('.nb-menu button:visible').all_inner_texts()][:6]); pg.locator('.nb-menu-mark').first.tap(); pg.wait_for_timeout(300)
    print('tile shows the drawing:', pg.locator('.obs-quad-photos .photo-open .nb-light-ink path').count()>0)
    pg.screenshot(path='punchphoto_form.png')
    pg.keyboard.press('Escape'); pg.goto(BASE+'#/field-notes/punch'); pg.wait_for_timeout(800); pg.locator('text=Walk').first.tap(); pg.wait_for_selector('.pb-add'); pg.wait_for_timeout(500)
    # Export: captions under the photos, the drawing laid into the photo.
    pg.locator('.pb-gear').tap(); pg.locator('.obs-menu button:has-text("Export")').tap(); pg.wait_for_selector('.pe-page', timeout=60000); pg.wait_for_timeout(800)
    with pg.expect_download(timeout=60000) as dl: pg.locator('.pe-acts button.primary').tap()
    import pypdf
    r=pypdf.PdfReader(dl.value.path()); txt='\n'.join(q.extract_text() for q in r.pages)
    print('pdf captions:', [w for w in ['Latch side scuff','North jamb, daylight at head'] if w in txt], '| drawing read for printing:', any(store['pads'][0]['id'] in u for u in marklog) if store['pads'] else None)
    open('/tmp/punchphotos.pdf','wb').write(open(dl.value.path(),'rb').read())
    print('errors:', errs); b.close()
