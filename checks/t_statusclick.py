"""Change register: clicking a PR's or ASI's status opens its choices; choosing one saves it."""
from common import *
from urllib.parse import unquote
F=lambda i,kind,num: {'id':'e%07d-0000-4000-8000-000000000000'%i,'project_id':PROJ,'kind':kind,'number':num,'title':'T','values':{},'file_path':None,'issuance_id':None,'issued_by':UID,'issued_at':'2026-11-%02dT12:00:00Z'%(i+1)}
forms=[F(1,'pr','PR #01'),F(2,'asi','ASI #1'),F(3,'rfi_response','RFI-1')]
def patch(r):
    fid=re.search(r'id=eq\.([0-9a-f-]+)',unquote(r.url)).group(1); body=json.loads(r.post_data)
    for f in forms:
        if f['id']==fid: f.update(body)
    return [{'id':fid}]
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); ctx=b.new_context(viewport={'width':1440,'height':900}); install(ctx,{'issued_forms':lambda r:forms,'issued_form_links':[],'PATCH:issued_forms':patch}); signed_in(ctx)
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.click('td.p-name'); pg.wait_for_timeout(300); pg.goto(BASE+'#/ca-logs'); pg.wait_for_selector('td.reg-num')
    row=lambda n: pg.locator(f'tr:has(td.reg-num:text-is("{n}"))').first
    pg.locator('table.register tbody').screenshot(path='status_pill.png')
    row('PR #01').locator('button.pr-status').click(); print('PR click → menu:',pg.locator('.pick-menu button').all_inner_texts())
    pg.click('.pick-menu button:has-text("Approved")'); pg.wait_for_timeout(600); pg.mouse.click(5,5); pg.wait_for_timeout(300)
    row('ASI #1').locator('button.pr-status').click(); pg.click('.pick-menu button:has-text("Rejected")'); pg.wait_for_timeout(600)
    print('now:',row('PR #01').locator('td.col-status').inner_text(),'|',row('ASI #1').locator('td.col-status').inner_text(),'| saved:',[f['values'] for f in forms[:2]],'| RFI status cell empty:',row('RFI-1').locator('td.col-status').inner_text()=='')
    print('errors:',errs); b.close()
