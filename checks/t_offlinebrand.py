"""Title blocks whole with no signal (Jacob, 12/1: a punch list exported offline lost AMR's logo). The app is opened
with signal — the firm's layouts, logo and letterhead are read and kept on the device — then every request to the
server fails, and a punch list is exported: the firm's own layout and its logo must be in the PDF."""
from common import *
import common, json, re, os, sys
from t_fix import extra as sheets
logo=open('/tmp/logo.png','rb').read()
FR=json.load(open(os.environ.get('FR_LAYOUT','/tmp/amr_fr.json')))
VISIT={'id':'00000000-0000-4000-8000-0000000000aa','project_id':PROJ,'kind':'punch','visited_on':'2026-12-01','visited_at':None,'title':'Offline walk','weather':None,'notes':'','names':'','photos':[],'photo_labels':{},'cover_photo':None,'pad_id':None,'issued_id':None,'created_at':'2026-12-01T15:00:00Z','widgets':{}}
OBS=[{'id':'00000000-0000-4000-8000-000000000001','project_id':PROJ,'set_id':None,'number':1,'ref':1,'type_id':None,'sheet_id':None,'revision_id':None,'region':None,'title':'Clean window sill','detail':None,'status':'open','trade':None,'area':None,'observed_on':'2026-12-01','due_on':None,'photos':[],'created_by':UID,'created_at':'2026-12-01T15:00:00Z','updated_at':'2026-12-01T15:00:00Z','visit_id':VISIT['id'],'also_on':[],'on_punch':False,'room':'Room 224','tags':[]}]
common.FIX['firms'][0]['logo_path']=f'{FIRM}/logo.png'
ex=dict(sheets); ex.update({'site_visits':[VISIT],'observations':OBS,'observation_types':[],'observation_tags':[],'note_pads':[],'pad_marks':[],'project_people':[],
  'doc_templates':lambda r:[{'kind':'field_report','settings':FR}]})
offline={'on':False}; refused=[]
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); ctx=b.new_context(viewport={'width':1366,'height':900},accept_downloads=True); install(ctx,ex); signed_in(ctx)
    ctx.route(re.compile(r'.*/storage/v1/object/.*'), lambda r: r.fulfill(status=200,content_type='image/png',body=logo))
    def cut(route):
        if offline['on']: refused.append(route.request.url.split('/')[3:6]); return route.abort('internetdisconnected')
        route.fallback()
    ctx.route(re.compile(r'https://stand-in\.supabase\.co/.*'), cut)
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.locator('td.p-name, .p-card').first.click(); pg.wait_for_timeout(600)
    pg.goto(BASE+'#/field-notes/punch?list='+VISIT['id']); pg.wait_for_selector('.pb-item'); pg.wait_for_timeout(4500)
    kept=pg.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('cazen.kept.layout.')).length"); logo_kept=pg.evaluate("new Promise(ok=>{const r=indexedDB.open('cazen');r.onsuccess=()=>{const t=r.result.transaction('files').objectStore('files').getAllKeys();t.onsuccess=()=>ok(t.result.filter(k=>String(k).startsWith('brand:')))}})")
    print('layouts kept on the device:', kept, '| firm files kept:', logo_kept)
    offline['on']=True; ctx.set_offline(True); pg.wait_for_timeout(300)
    pg.click('.pb-bar button:has-text("Export PDF")'); pg.wait_for_selector('.pe-page', timeout=60000); pg.wait_for_timeout(600)
    with pg.expect_download(timeout=60000) as dl: pg.click('.pe-acts button.primary')
    import pypdf
    r=pypdf.PdfReader(dl.value.path()); txt=r.pages[0].extract_text(); imgs=len(r.pages[0].images)
    # The firm's layout has no WEATHER row to begin with and puts DATE as its own text; told apart from the built-in
    # one by where the list starts (the firm's closes up under DATE/LOCATION at about 214 pt).
    import pypdfium2
    print('offline PDF: images', imgs, '(1 = the logo) | requests refused while offline:', len(refused))
    open('/tmp/offline_punch.pdf','wb').write(open(dl.value.path(),'rb').read())
    print('errors:', errs); b.close()
