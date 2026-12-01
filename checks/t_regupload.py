"""Change Documents → a PR with no sheets → Upload sheets: the upload screen opens set to that PR (kind, number, date,
subject); saving files the set under the existing entry (issuance_id, and its cover when it had no PDF) — no second
register entry. A PR with sheets offers Add or move sheets (reopens its set)."""
import base64
from common import *
posts=[]; puts={}
def post(name, body):
    def h(req):
        try: posts.append((name, json.loads(req.post_data or 'null')))
        except Exception: posts.append((name, req.post_data))
        return body
    return h
def blob(route):
    u=route.request.url
    k=base64.urlsafe_b64decode(u.split('/blob/put/')[1]).decode(); puts[k]=route.request.post_data_buffer
    return route.fulfill(status=200,body='')
E='e0000001-0000-4000-8000-000000000000'
entry={'id':E,'project_id':PROJ,'kind':'pr','number':'PR #02','title':'Canopy lighting','values':{},'file_path':None,'issuance_id':None,'issued_by':UID,'issued_at':'2026-04-22T17:00:00Z'}
withsheets=dict(entry,id='e0000002-0000-4000-8000-000000000000',number='PR #01',title='Floor box',issuance_id='iss-old',file_path='r2:x.pdf')
patches=[]
def patch_forms(r):
    body=json.loads(r.post_data); patches.append(body); return [{'id':E}]
fx={'issued_forms':lambda r:[entry,withsheets],'issued_form_links':[],'issuances':[],
    'POST:issuances':post('issuances',{'id':'iss-1'}),'POST:sheets':post('sheets',{'id':'sh-a201','title':'FLOOR PLAN'}),
    'POST:sheet_revisions':post('sheet_revisions',{'id':'srev-1'}),'POST:issued_forms':post('issued_forms',[]),'PATCH:issued_forms':patch_forms,'PATCH:issuances':post('issuances.patch',[])}
def files(route):
    b=json.loads(route.request.post_data or '{}'); a=b.get('action'); k=b.get('key','')
    if a=='put': return route.fulfill(status=200,content_type='application/json',body=json.dumps({'key':k,'url':'https://stand-in.supabase.co/blob/put/'+base64.urlsafe_b64encode(k.encode()).decode()}))
    route.fulfill(status=200,content_type='application/json',body='{}')
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); ctx=b.new_context(viewport={'width':1440,'height':950}); install(ctx,fx); signed_in(ctx)
    ctx.route(re.compile(r'.*/functions/v1/files.*'),files); ctx.route(re.compile(r'.*/blob/.*'),blob)
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.click('td.p-name'); pg.wait_for_selector('.overview'); pg.goto(BASE+'#/ca-logs'); pg.wait_for_selector('td.reg-num')
    row=lambda n: pg.locator(f'tr:has(td.reg-num:text-is("{n}"))').first
    print('PR #02 links:',row('PR #02').locator('td.right button').all_inner_texts(),'| PR #01 links:',row('PR #01').locator('td.right button').all_inner_texts())
    row('PR #01').click(button='right'); print('PR #01 menu:',pg.locator('.pick-menu button').all_inner_texts()); pg.mouse.click(5,5); pg.wait_for_timeout(200)
    row('PR #02').locator('button:has-text("Upload sheets")').click(); pg.wait_for_selector('.upload-panel input[type=file]')
    pg.set_input_files('.upload-panel input[type=file]','change_doc.pdf'); pg.wait_for_selector('.upload-panel .actions button.primary',timeout=40000); pg.wait_for_timeout(3000)
    f=lambda sel: pg.input_value(sel)
    print('upload set to: kind',pg.eval_on_selector('.upload-panel .form select','s=>s.value'),'| name',f('.upload-panel .form label:has-text("Set name") input'),'| date',f('.upload-panel .form input[type=date]'),'| subject',f('.upload-panel .form label:has-text("Subject") input'))
    pg.click('.upload-panel .actions button.primary'); pg.wait_for_selector('.upload-chip.done',timeout=60000); pg.wait_for_timeout(500)
    print('posted:',sorted(set(n for n,_ in posts)),'| new register entries:',sum(1 for n,_ in posts if n=='issued_forms'))
    print('entry updated with:',patches)
    print('errors:',errs); b.close()
