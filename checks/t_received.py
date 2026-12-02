"""Change register: Add a received → Change order: next number, date, subject, the contractor's PDF, PRs ticked → logged with
no cover sheet; the PDF filed on it; the PRs under it; its cost their total."""
import base64
from common import *
from urllib.parse import unquote
F=lambda i,kind,num,title,v={}: {'id':'e%07d-0000-4000-8000-000000000000'%i,'project_id':PROJ,'kind':kind,'number':num,'title':title,'values':dict(v),'file_path':None,'issuance_id':None,'issued_by':UID,'issued_at':'2026-11-%02dT12:00:00Z'%(i+1)}
forms=[F(1,'pr','PR #01','Canopy',{'pr.price':'4850','pr.decision':'approved'}),F(2,'pr','PR #02','Hose bib',{'pr.price':'-1200'}),F(3,'pr','PR #03','Gravel',{'pr.price':'900'}),F(4,'change_order','CO-001','Earlier')]
links=[]; puts={}
def ins(r):
    row=json.loads(r.post_data); forms.append(row); return row
def patch(r):
    fid=re.search(r'id=eq\.([0-9a-f-]+)',unquote(r.url)).group(1); body=json.loads(r.post_data)
    for f in forms:
        if f['id']==fid: f.update(body)
    return [{'id':fid}]
def addlinks(r):
    links.extend(json.loads(r.post_data)); return []
def files(route):
    b=json.loads(route.request.post_data or '{}'); k=b.get('key','')
    if b.get('action')=='put': return route.fulfill(status=200,content_type='application/json',body=json.dumps({'key':k,'url':'https://stand-in.supabase.co/blob/put/'+base64.urlsafe_b64encode(k.encode()).decode()}))
    route.fulfill(status=200,content_type='application/json',body='{}')
def blob(route):
    k=base64.urlsafe_b64decode(route.request.url.split('/blob/put/')[1]).decode(); puts[k]=len(route.request.post_data_buffer or b''); route.fulfill(status=200,body='')
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); ctx=b.new_context(viewport={'width':1440,'height':950})
    install(ctx,{'issued_forms':lambda r:forms,'issued_form_links':lambda r:links,'POST:issued_forms':ins,'PATCH:issued_forms':patch,'POST:issued_form_links':addlinks}); signed_in(ctx)
    ctx.route(re.compile(r'.*/functions/v1/files.*'),files); ctx.route(re.compile(r'.*/blob/put/.*'),blob)
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.click('td.p-name'); pg.wait_for_timeout(300); pg.goto(BASE+'#/ca-logs'); pg.wait_for_selector('td.reg-num')
    print('closed:',pg.locator('.new-doc').inner_text())
    pg.click('button:has-text("Create new document")'); print('types:',pg.locator('.newdoc .chip').all_inner_texts(),'| choices:',[t.split(chr(10))[0] for t in pg.locator('.newdoc-choice').all_inner_texts()])
    pg.locator('.newdoc').screenshot(path='newdoc.png')
    pg.click('.newdoc-choice:has-text("From an existing")'); pg.wait_for_selector('.received')
    print('number offered:',pg.input_value('.received-fields input.mono'),'| PRs offered:',pg.locator('.received-prs label').all_inner_texts())
    pg.fill('.received-fields label.grow input','Electrical service and gravel')
    pg.set_input_files('.received input[type=file]','sheet.pdf')
    pg.locator('.received-prs label:has-text("PR #01") input').check(); pg.locator('.received-prs label:has-text("PR #03") input').check()
    print('summary:',pg.inner_text('.received-prs p'),'| button:',pg.inner_text('.received .primary'))
    pg.locator('.received').screenshot(path='received.png')
    pg.click('.received .primary'); pg.wait_for_timeout(1500)
    co=[f for f in forms if f['number']=='CO-002']
    print('logged:',[(f['kind'],f['number'],f['title'],f['issued_at'][:10],bool(f['file_path'])) for f in co],'| PDF stored:',list(puts.values()),'| links:',[(l['parent_id'][:8],l['child_id'][:8]) for l in links])
    print('register now:',[' '.join(t.split()) for t in pg.locator('tbody tr').all_inner_texts()][:6])
    # an ASI with its sheets: added, then the upload screen opens set to it
    pg.click('button:has-text("Create new document")'); pg.click('.newdoc .chip:has-text("ASI")'); pg.click('.newdoc-choice:has-text("From an existing")'); pg.wait_for_selector('.received')
    pg.fill('.received-fields label.grow input','Door hardware'); n=pg.input_value('.received-fields input.mono')
    pg.check('.received-sheets input'); print('button:',pg.inner_text('.received .primary'))
    pg.click('.received .primary'); pg.wait_for_selector('.upload-panel input[type=file]',timeout=8000)
    print('ASI',n,'added:',[f['number'] for f in forms if f['kind']=='asi'],'| upload screen opened:',pg.locator('.upload-panel').count()==1)
    pg.set_input_files('.upload-panel input[type=file]','change_doc.pdf'); pg.wait_for_selector('.upload-panel .actions button.primary',timeout=40000); pg.wait_for_timeout(2000)
    print('   set to: kind',pg.eval_on_selector('.upload-panel .form select','s=>s.value'),'| name',pg.input_value('.upload-panel .form label:has-text("Set name") input'),'| subject',pg.input_value('.upload-panel .form label:has-text("Subject") input'))
    pg.locator('.upload-panel button:has-text("Cancel"), .upload-panel .pv-close, .upload-panel button[aria-label="Cancel"]').first.click() if pg.locator('.upload-panel button:has-text("Cancel")').count() else pg.keyboard.press('Escape')
    pg.wait_for_timeout(500); pg.goto(BASE+'#/ca-logs'); pg.wait_for_selector('td.reg-num')
    # writing a cover sheet for a change order, with PRs chosen first
    pg.click('button:has-text("Create new document")'); pg.click('.newdoc-choice:has-text("Write a new cover sheet")')
    print('write path offers:',pg.locator('.newdoc .received label').all_inner_texts()[:4],'| button:',pg.inner_text('.newdoc .received .primary'))
    pg.locator('.newdoc .received-prs label:has-text("PR #02") input').check(); pg.click('.newdoc .received .primary'); pg.wait_for_timeout(1200)
    print('form opened:',pg.inner_text('h1'))
    print('errors:',errs); b.close()
