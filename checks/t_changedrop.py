# Change Documents (12/18): the Create new document box takes a dropped PDF into the Drawings page's
# upload, which reads the cover (kind, number, date, subject), sorts sheets and manual pages, and
# saves the register entry. The button opens the same upload; with no cover it starts as an ASI.
import base64
from common import *
import pypdf, io
OLD='r2:'+PROJ+'/specs/sec-paint/0.pdf'
old_pdf=open('old_painting.pdf','rb').read()
CUR=[{'section_id':'sec-paint','project_id':PROJ,'number':'09 91 00','title':'PAINTING','division':'09','is_void':False,'sort_key':'09 91 00',
      'revision_id':'rev-paint-0','revision_index':0,'revision_label':None,'file_path':OLD,'pages':5,'issuance_kind':'bid_set','issuance_number':'Bid Set',
      'issued_on':'2026-09-01','revision_count':1}]
posts=[]; puts={}
def post(name, body):
    def h(req):
        try: posts.append((name, json.loads(req.post_data or 'null')))
        except Exception: posts.append((name, req.post_data))
        return body
    return h
fx={'current_specs':CUR,
    'issuances':[{'kind':'asi','number':'ASI-003','issued_on':'2026-10-01','created_at':'2026-10-01T00:00:00Z'}],
    'spec_sections':lambda req: [{'id':'sec-paint','title':'PAINTING'}] if '09%2091%2000' in req.url or '09+91+00' in req.url else [],
    'POST:issuances':post('issuances',{'id':'iss-1'}),'POST:sheets':post('sheets',{'id':'sh-a201','title':'FLOOR PLAN'}),
    'POST:sheet_revisions':post('sheet_revisions',{'id':'srev-1'}),'POST:spec_sections':post('spec_sections',{'id':'sec-store','title':'STOREFRONTS'}),
    'POST:spec_revisions':post('spec_revisions',{'id':'sprev'}),'POST:issued_forms':post('issued_forms',[]),'PATCH:issuances':post('issuances.patch',[])}
def files(route):
    b=json.loads(route.request.post_data or '{}'); a=b.get('action'); k=b.get('key','')
    if a=='put': return route.fulfill(status=200,content_type='application/json',body=json.dumps({'key':k,'url':'https://stand-in.supabase.co/blob/put/'+base64.urlsafe_b64encode(k.encode()).decode()}))
    if a=='get': return route.fulfill(status=200,content_type='application/json',body=json.dumps({'url':'https://stand-in.supabase.co/blob/old'}))
    if a=='confirm': return route.fulfill(status=404 if k not in puts else 200,content_type='application/json',body=json.dumps({'error':"didn't arrive"} if k not in puts else {}))
    return route.fulfill(status=200,content_type='application/json',body='{}')
def blob(route):
    u=route.request.url
    if '/blob/old' in u: return route.fulfill(status=200,content_type='application/pdf',body=old_pdf)
    k=base64.urlsafe_b64decode(u.split('/blob/put/')[1]).decode(); puts[k]=route.request.post_data_buffer
    return route.fulfill(status=200,body='')
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); ctx=b.new_context(viewport={'width':1440,'height':950}); install(ctx,fx); signed_in(ctx)
    ctx.route(re.compile(r'.*/functions/v1/files.*'),files); ctx.route(re.compile(r'.*/blob/.*'),blob)
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.click('td.p-name'); pg.wait_for_selector('.overview'); pg.goto(BASE+'#/ca-logs'); pg.wait_for_selector('.new-doc-drop')
    print('box:', pg.inner_text('.new-doc-drop').replace('\n',' | '))
    # The button: the same upload, empty, taken as an ASI until a cover says otherwise.
    pg.click('.new-doc-drop button:has-text("Create new document")'); pg.wait_for_selector('.upload-panel')
    print('button → upload open, drop area:', pg.locator('.upload-panel [data-help="upload-drop"]').count(), '| issued as:', pg.eval_on_selector('.upload-panel .form select','s=>s.value'))
    pg.locator('.upload-panel button:has-text("Cancel")').first.click(); pg.wait_for_timeout(400)
    # A drag over the box lights it; a drop opens the upload with the file.
    data=base64.b64encode(open('change_doc.pdf','rb').read()).decode()
    pg.evaluate("""(d)=>{const bin=atob(d),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i)
      const dt=new DataTransfer();dt.items.add(new File([u],'ASI 004.pdf',{type:'application/pdf'}));window.__dt=dt
      document.querySelector('.new-doc-drop').dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:dt}))}""", data)
    pg.wait_for_timeout(150); print('drag over → lit:', pg.locator('.new-doc-drop.over').count(), '|', pg.inner_text('.new-doc-hint'))
    pg.evaluate("document.querySelector('.new-doc-drop').dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:window.__dt}))")
    pg.wait_for_selector('.change-manual tbody tr',timeout=30000); pg.wait_for_timeout(2500)
    f=lambda sel: pg.input_value(sel)
    print('read: kind',pg.eval_on_selector('.upload-panel .form select','s=>s.value'),'| name:',f('.upload-panel .form label:has-text("Set name") input'),
          '| date:',f('.upload-panel .form input[type=date]'),'| subject:',f('.upload-panel .form label:has-text("Subject") input'))
    print('parts:',pg.evaluate("[...document.querySelectorAll('select.role-cell')].map(s=>s.value)"))
    btn='.upload-panel .actions button.primary'; print('save:',pg.inner_text(btn))
    pg.click(btn); pg.wait_for_selector('.upload-chip.done',timeout=60000)
    form=[b for n,b in posts if n=='issued_forms'][0]; print('register entry:',{k:form.get(k) for k in ('kind','number','title','file_path')})
    print('errors:',errs); b.close()
