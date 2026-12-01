"""Change register: right-click any document → Edit / Delete; Delete asks first, then removes the entry, its links and (if
no other entry shares it) its PDF; a member who isn't an admin has no Delete."""
from common import *
from urllib.parse import unquote
mk=lambda i,kind,num,title,iss=None,fp=None: {'id':'d%07d-0000-4000-8000-000000000000'%i,'project_id':PROJ,'kind':kind,'number':num,'title':title,'values':{},'file_path':fp,'issuance_id':iss,'issued_by':UID,'issued_at':'2026-11-%02dT12:00:00Z'%(i+1)}
ISS='66666666-6666-4666-8666-666666666669'
def fresh():
    return {'forms':[mk(1,'pr','PR #01','Canopy',ISS,None),mk(2,'pr','PR #01','Canopy',ISS,'r2:%s/forms/pr/x.pdf'%PROJ),mk(3,'change_order','CO-001','One'),mk(4,'pr','PR #02','Hose bib'),mk(5,'rfi_response','RFI-003','Door hardware',None,'r2:%s/forms/rfi/y.pdf'%PROJ)],
            'links':[{'parent_id':'d0000003-0000-4000-8000-000000000000','child_id':'d0000004-0000-4000-8000-000000000000','project_id':PROJ}],'deleted_files':[]}
def run(role):
    st=fresh()
    def del_forms(r):
        fid=re.search(r'id=eq\.([0-9a-f-]+)',unquote(r.url)).group(1)
        if role!='owner': return []
        gone=[f for f in st['forms'] if f['id']==fid]; st['forms']=[f for f in st['forms'] if f['id']!=fid]; return [{'id':g['id']} for g in gone]
    def del_links(r):
        u=unquote(r.url); ids=re.findall(r'(?:parent_id|child_id)\.eq\.([0-9a-f-]+)',u)
        st['links']=[l for l in st['links'] if l['parent_id'] not in ids and l['child_id'] not in ids]; return []
    def forms(r):
        u=unquote(r.url); m=re.search(r'file_path=eq\.([^&]+)',u)
        return [f for f in st['forms'] if f['file_path']==m.group(1)] if m else st['forms']
    def files(route):
        b=json.loads(route.request.post_data or '{}')
        if b.get('action')=='delete': st['deleted_files']+=b.get('keys',[]); return route.fulfill(status=200,content_type='application/json',body=json.dumps({'deleted':len(b.get('keys',[])),'failed':0}))
        route.fulfill(status=200,content_type='application/json',body='{}')
    extra={'issued_forms':forms,'issued_form_links':lambda r: st['links'],'DELETE:issued_forms':del_forms,'DELETE:issued_form_links':del_links}
    with sync_playwright() as p:
        b=p.chromium.launch(channel='chrome'); ctx=b.new_context(viewport={'width':1440,'height':900}); install(ctx,extra); signed_in(ctx)
        if role!='owner': ctx.route(re.compile(r'.*/rest/v1/firm_members.*'),lambda r: r.fulfill(status=200,content_type='application/json',body=json.dumps([{'firm_id':FIRM,'role':'member'}])))
        ctx.route(re.compile(r'.*/functions/v1/files.*'),files)
        pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.click('td.p-name'); pg.wait_for_timeout(300); pg.goto(BASE+'#/ca-logs'); pg.wait_for_selector('td.reg-num')
        nums=lambda: [t.strip() for t in pg.locator('td.reg-num').all_inner_texts()]
        print(f'[{role}] register:',nums())
        pg.locator('tr:has(td.reg-num:text-is("RFI-003"))').click(button='right'); print('  RFI menu:',pg.locator('.pick-menu button').all_inner_texts())
        if role!='owner': print('  errors:',errs); b.close(); return
        pg.click('.pick-menu button:has-text("Delete")'); print('  asks:',' '.join(pg.inner_text('.pick-menu-confirm').split()))
        pg.click('.pick-menu-confirm button:has-text("Cancel")'); print('  after Cancel, still there:','RFI-003' in nums(),'| menu open:',pg.locator('.pick-menu').count())
        pg.keyboard.press('Escape'); pg.mouse.click(5,5); pg.wait_for_timeout(200)
        # the duplicate PR with no file
        pg.locator('tr:has(td.reg-num:text-is("PR #01"))').first.click(button='right'); pg.click('.pick-menu button:has-text("Delete")')
        print('  duplicate asks:',' '.join(pg.inner_text('.pick-menu-confirm').split()))
        pg.click('.pick-menu-confirm button:has-text("Delete")'); pg.wait_for_timeout(800)
        print('  after:',nums(),'| left:',[(f['number'],bool(f['file_path'])) for f in st['forms'] if f['number']=='PR #01'],'| files deleted:',st['deleted_files'])
        # a change order with a PR in it
        pg.locator('tr:has(td.reg-num:text-is("CO-001"))').click(button='right'); pg.click('.pick-menu button:has-text("Delete")')
        print('  CO asks:',' '.join(pg.inner_text('.pick-menu-confirm').split()))
        pg.click('.pick-menu-confirm button:has-text("Delete")'); pg.wait_for_timeout(800)
        print('  after:',nums(),'| links left:',len(st['links']))
        print('  errors:',errs); b.close()
run('owner'); run('member')
