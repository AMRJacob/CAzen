"""Punch lists (Jacob, 11/30): the third book is Punch List — dated lists, items added fast (room, what, Enter), under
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
OBS=[ob(1,'Paint touch-up at door frame',trade='Paint',room='Room 104',photos=['r2:p/ph1.jpg','r2:p/ph2.jpg'],sheet_id=S1,revision_id=R1,region={'x':0.5,'y':0.5},detail='Scuffed at the latch side.\nDiscussed with: Bo',tags=['Owner item'],area='Bldg A'),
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
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); ctx=b.new_context(accept_downloads=True,**(PHONE if PH else {'viewport':{'width':1440,'height':950}}))
    install(ctx,extra); signed_in(ctx)
    ctx.route(re.compile(r'.*/functions/v1/files.*'),files); ctx.route(re.compile(r'.*/blob/.*'),blob)
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    tap=lambda sel: (pg.locator(sel).first.tap() if PH else pg.locator(sel).first.click())
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.locator('td.p-name, .p-card').first.click(); pg.wait_for_timeout(500)
    if not PH: print('shelf:', pg.locator('.nb-table .nb-tome').evaluate_all('els=>els.map(e=>e.title)'))
    pg.goto(BASE+'#/field-notes/punch'); pg.wait_for_selector('.pb-new'); pg.wait_for_timeout(300)
    pg.fill('.pb-new-row input[aria-label=Name]','Substantial completion walk'); tap('.pb-new-row button.primary'); pg.wait_for_selector('.pb-add'); pg.wait_for_timeout(300)
    lid=state['visits'][0]['id'] if state['visits'] else None
    print('buildings off by default: sort options', pg.locator('.pb-bar select').first.locator('option').all_inner_texts(), '| building filter:', pg.locator('.pb-bar select[aria-label=Building]').count(), '| toggle in the head:', pg.locator('.pb-head-opt').count())
    print('punch list made:', [(v['kind'],v['title']) for v in state['visits']], '| head:', pg.locator('.pb-name').input_value())
    # Quick add: room, a suggestion from an earlier title, then two typed.
    pg.fill('.pb-room','Room 104'); pg.locator('.pb-title').fill('pain'); pg.wait_for_timeout(150)
    print('suggested:', pg.locator('.pb-add .obs-suggest button').all_inner_texts()); tap('.pb-add .obs-suggest button'); pg.wait_for_timeout(300)
    pg.locator('.pb-title').fill('Outlet cover missing'); pg.keyboard.press('Enter'); pg.wait_for_timeout(200)
    pg.fill('.pb-room','Corridor 1'); pg.locator('.pb-title').fill('Ceiling tile stained'); pg.keyboard.press('Enter'); pg.wait_for_timeout(1500)
    print('sent:', [(x['title'],x.get('room'),x.get('visit_id')==lid) for x in state['sent']], '| focus stays:', pg.evaluate("document.activeElement.className"))
    # An item made with a photo, a trade and tag, and a drawing tag, straight from the quick add (Jacob, 12/1).
    pg.locator('.pb-add input[type=file][multiple]').set_input_files('/tmp/ph1.jpg'); pg.wait_for_timeout(1200)
    print('photo on the next item:', pg.locator('.pb-with-photo').count())
    tap('.pb-with:has-text("Tag")'); pg.locator('.pb-add-tags .obs-tag-search').fill('glaz'); pg.keyboard.press('Enter'); pg.wait_for_timeout(100)
    pg.locator('.pb-add-tags .obs-tag-search').fill('Owner walk'); pg.keyboard.press('Enter'); pg.wait_for_timeout(100)
    tap('.pb-add-tags .link:has-text("Done")')
    tap('.pb-with:has-text("Drawing")'); pg.fill('.spot-bar input','101'); pg.click('.spot-list button'); pg.wait_for_selector('.spot-page img',timeout=15000); pg.wait_for_timeout(400)
    bx=pg.locator('.spot-page').bounding_box(); pg.mouse.click(bx['x']+bx['width']*0.4,bx['y']+bx['height']*0.6); pg.wait_for_timeout(250)
    pg.click('.spot-menu .nb-menu-mark'); pg.wait_for_timeout(450); pg.click('.spot-menu .nb-menu-spot:has-text("Close")'); pg.wait_for_timeout(300)
    print('bar now:', [t.replace('\n',' ') for t in pg.locator('.pb-add-with .pb-with').all_inner_texts()])
    pg.fill('.pb-room','Lobby'); pg.locator('.pb-title').fill('Storefront sealant gap'); pg.keyboard.press('Enter'); pg.wait_for_timeout(1500)
    x=[r for r in state['sent'] if r['title']=='Storefront sealant gap'][0]
    print('sent with:', {'photos': len(x.get('photos') or []), 'trade': x.get('trade'), 'tags': x.get('tags'), 'sheet': x.get('sheet_id')==S1, 'region': bool(x.get('region'))}, '| bar cleared:', pg.locator('.pb-with-photo').count()==0 and pg.locator('.pb-with.set').count()==0)
    state['sent']=[r for r in state['sent'] if r['title']!='Storefront sealant gap']; state['obs']=[o for o in state['obs'] if o['title']!='Storefront sealant gap']
    pg.fill('.pb-room','Corridor 1')
    heads=lambda: [h.split('\n')[0] for h in pg.locator('.pb-group-h').all_inner_texts()]
    print('by room:', heads(), [g.locator('.pb-item-t').all_inner_texts() for g in pg.locator('.pb-group').all()])
    # Add the earlier observation with photos and a drawing tag.
    tap('.pb-gear'); tap('.obs-menu button:has-text("Add existing")'); pg.wait_for_selector('.obs-picker')
    pg.locator('.obs-picker-list label:has-text("Paint touch-up at door frame") input').check(); tap('.obs-picker .actions .primary'); pg.wait_for_timeout(1200)
    print('added existing:', [(i[:8],p.get('also_on')==[lid]) for i,p in state['patches']])
    pg.select_option('.pb-bar select', 'trade'); pg.wait_for_timeout(200); print('by trade:', heads())
    print('pill sub-line without buildings:', pg.locator('.pb-item:has-text("Paint touch-up at door frame") .pb-item-sub').first.inner_text())
    def buildings(on):
        tap('.pb-gear'); tap('.obs-menu button:has-text("Settings")'); pg.wait_for_selector('.pb-settings')
        box=pg.locator('.pb-set-opt input'); (box.check() if on else box.uncheck()); tap('.pb-set-end button'); pg.wait_for_timeout(600)
    buildings(True)
    print('turned on: sort options', pg.locator('.pb-bar select').first.locator('option').all_inner_texts(), '| building filter:', pg.locator('.pb-bar select[aria-label=Building]').count(), '| saved:', [v.get('widgets') for v in state['visits']][-1:])
    print('pill sub-line with buildings:', pg.locator('.pb-item:has-text("Paint touch-up at door frame") .pb-item-sub').first.inner_text())
    buildings(False)
    pg.select_option('.pb-bar select', 'room'); pg.wait_for_timeout(200)
    # Close one with its tick.
    pg.locator('.pb-item:has-text("Outlet cover missing") .pb-tick').click(); pg.wait_for_timeout(600)
    print('closed by tick:', [p.get('status') for i,p in state['patches'] if 'status' in p], '| struck:', pg.locator('.pb-item.done').count())
    pg.screenshot(path='punch_page.png', full_page=True)
    # Export: preview, hide one photo, download, read the PDF back.
    tap('.pb-bar button:has-text("Export PDF")'); pg.wait_for_selector('.pe-page', timeout=60000); pg.wait_for_timeout(800)
    print('preview: pages', pg.locator('.pe-page').count(), '| items', pg.locator('.pe-item').count(), '| headings', pg.locator('.pe-head').all_inner_texts())
    first=pg.locator('.pe-page').first.get_attribute('src')
    # Leave one item off, hide one photo; the pages are drawn again.
    pg.locator('.pe-item:has-text("Ceiling tile stained") input[type=checkbox]').uncheck(); pg.wait_for_timeout(200)
    pg.locator('.pe-item:has-text("Paint touch-up at door frame") .pe-pic').first.click()
    pg.wait_for_function("(s) => { const i = document.querySelector('.pe-page'); return i && i.src !== s && !document.querySelector('.pe-pages.stale') }", arg=first, timeout=30000); pg.wait_for_timeout(300)
    print('after changes:', pg.locator('.pe-top p').inner_text(), '| redrawn:', pg.locator('.pe-page').first.get_attribute('src') != first)
    pg.screenshot(path='punch_export.png')
    with pg.expect_download(timeout=60000) as dl: tap('.pe-acts button.primary')
    path=dl.value.path(); import pypdf
    r=pypdf.PdfReader(path); txt='\n'.join(pg_.extract_text() for pg_ in r.pages)
    imgs=sum(len(pg_.images) for pg_ in r.pages)
    print('pdf:', dl.value.suggested_filename, '| pages', len(r.pages), '| images', imgs, '| has', [w for w in ['Substantial completion walk','ROOM 104','Paint touch-up at door frame','Scuffed at the latch side','CLOSED','Owner item','Page 1 of'] if w in txt], '| left off item gone:', 'Ceiling tile stained' not in txt and 'CORRIDOR 1' not in txt)
    open('/tmp/punch.pdf','wb').write(open(path,'rb').read())
    tap('.pe-acts .link')
    # The observation window: four parts, no type chips, title suggestions, tags, For.
    tap('.pb-item-main:has-text("Paint touch-up at door frame")'); pg.wait_for_selector('.obs-quads')
    print('form parts:', pg.locator('.obs-quad').evaluate_all('els=>els.map(e=>e.getAttribute("aria-label"))'), '| type chips:', pg.locator('.obs-types').count(),
          '| room:', pg.locator('.obs-room').input_value(), '| tags:', pg.locator('.obs-tag-chip').all_inner_texts(), '| for:', pg.locator('.obs-for .obs-place').all_inner_texts())
    tap('.obs-tag-add'); print('building section in the window (list not by building):', pg.locator('.obs-buildings .obs-tags-h:has-text("Building")').count(), '| the observation already has one, so it shows:', pg.locator('.obs-building-open').count())
    print('tag search focused:', pg.evaluate("document.activeElement.className"))
    print('offered with nothing typed:', pg.locator('.obs-buildings .obs-tag-trades').nth(1).locator('.chip').all_inner_texts())
    pg.locator('.obs-tag-search').fill('punch walk'); pg.keyboard.press('Enter'); pg.wait_for_timeout(100)
    pg.locator('.obs-tag-search').fill('own'); pg.wait_for_timeout(100); print('typed "own":', pg.locator('.obs-buildings .obs-tag-trades .chip').all_inner_texts())
    print('tags now:', pg.locator('.obs-tag-chip').all_inner_texts())
    # The trade panel's search: typing narrows trades and issues; Enter on an issue takes it.
    tap('.obs-meta .obs-tag-open:not(.obs-tag-add):not(.obs-building-open)'); pg.locator('.obs-tags .obs-tag-search').fill('seal'); pg.wait_for_timeout(100)
    print('typed "seal": trades', pg.locator('.obs-tags .obs-tag-trades .chip').all_inner_texts(), '| issues', pg.locator('.obs-tag-issues .chip').all_inner_texts()[:4])
    pg.locator('.obs-tags .obs-tag-search').fill('door latch'); pg.wait_for_timeout(100); first_issue=pg.locator('.obs-tag-issues .chip').first.inner_text()
    pg.keyboard.press('Enter'); pg.wait_for_timeout(150)
    print('Enter on', repr(first_issue), '→ trade:', pg.locator('.obs-meta .obs-tag-open').first.inner_text(), '| title:', pg.locator('.obs-title-box').input_value())
    pg.screenshot(path='punch_form.png', full_page=True)
    tap('.obs-form .actions .primary'); pg.wait_for_timeout(1200)
    print('saved tags:', [p.get('tags') for i,p in state['patches'] if 'tags' in p][-1:])
    # New observation from Details…, starting with the room and words typed.
    pg.fill('.pb-room','Room 210'); pg.locator('.pb-title').fill('Base missing'); tap('.pb-add button:has-text("Details")'); pg.wait_for_selector('.obs-quads')
    print('details opens with:', pg.locator('.obs-room').input_value(), '|', pg.locator('.obs-title-box').input_value(), '| for:', pg.locator('.obs-for .obs-place').all_inner_texts())
    pg.locator('.obs-title-box').fill('Base missing at'); pg.wait_for_timeout(100)
    tap('.obs-form .actions .link')
    pg.goto(BASE+'#/settings'); pg.wait_for_selector('.build-line'); print('settings:', pg.locator('.build-line').inner_text())
    print('errors:', errs); b.close()
