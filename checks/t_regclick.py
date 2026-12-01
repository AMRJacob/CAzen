"""Change register clicks: the number opens the PDF in the app (not a new tab); the subject and the cost are typed into their
cells and saved on clicking away (Enter too; Escape leaves it); a change order's own cost; a row without a PDF opens nothing."""
from common import *
from urllib.parse import unquote
pdf=open('sheet.pdf','rb').read()
F=lambda i,kind,num,title,fp: {'id':'e%07d-0000-4000-8000-000000000000'%i,'project_id':PROJ,'kind':kind,'number':num,'title':title,'values':{},'file_path':fp,'issuance_id':None,'issued_by':UID,'issued_at':'2026-11-%02dT12:00:00Z'%(i+1)}
forms=[F(1,'pr','PR #01','Canopy','r2:%s/forms/pr/x.pdf'%PROJ),F(2,'change_order','CO-001','One',None),F(3,'asi','ASI #1',None,'r2:%s/forms/asi/y.pdf'%PROJ)]
patches=[]
def patch(r):
    fid=re.search(r'id=eq\.([0-9a-f-]+)',unquote(r.url)).group(1); body=json.loads(r.post_data); patches.append((fid,body))
    for f in forms:
        if f['id']==fid: f.update(body)
    return [{'id':fid}]
extra={'issued_forms':lambda r:forms,'issued_form_links':[],'PATCH:issued_forms':patch}
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); ctx=b.new_context(viewport={'width':1440,'height':900}); install(ctx,extra); signed_in(ctx)
    ctx.route(re.compile(r'.*/functions/v1/files.*'), lambda r: r.fulfill(status=200,content_type='application/json',body=json.dumps({'url':'https://stand-in.supabase.co/blob/doc.pdf'})))
    ctx.route(re.compile(r'.*/blob/doc\.pdf'), lambda r: r.fulfill(status=200,content_type='application/pdf',body=pdf))
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e))); tabs=[]; ctx.on('page',lambda t: tabs.append(t))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.click('td.p-name'); pg.wait_for_timeout(300); pg.goto(BASE+'#/ca-logs'); pg.wait_for_selector('td.reg-num')
    row=lambda n: pg.locator(f'tr:has(td.reg-num:text-is("{n}"))').first
    row('PR #01').locator('td.reg-num').click(); pg.wait_for_timeout(1500)
    print('number click → in-app preview:',pg.locator('.sheet-viewer').count()>0,'| title:',pg.locator('.sheet-viewer').get_attribute('aria-label') if pg.locator('.sheet-viewer').count() else '?','| new tabs:',len(tabs))
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    if pg.locator('button:has-text("Close")').count(): pg.locator('button:has-text("Close")').first.click()
    pg.wait_for_timeout(300)
    row('CO-001').locator('td.reg-num').click(); pg.wait_for_timeout(500); print('CO-001 (no PDF) number click opens nothing:',pg.locator('.sheet-viewer').count()==0)
    # subject
    row('ASI #1').locator('td.col-title').click(); pg.keyboard.type('Door hardware'); pg.click('h1'); pg.wait_for_timeout(800)
    print('ASI subject typed, clicked away →',row('ASI #1').locator('td.col-title').inner_text(),'| saved:',[b for i,b in patches][-1])
    row('PR #01').locator('td.col-title').click(); pg.keyboard.press('Control+a'); pg.keyboard.type('Canopy lighting'); pg.keyboard.press('Enter'); pg.wait_for_timeout(800)
    print('PR subject with Enter →',row('PR #01').locator('td.col-title').inner_text())
    row('PR #01').locator('td.col-title').click(); pg.keyboard.type(' XXX'); pg.keyboard.press('Escape'); pg.wait_for_timeout(400)
    print('Escape leaves it →',row('PR #01').locator('td.col-title').inner_text(),'| patches so far:',len(patches))
    # cost
    row('PR #01').locator('td.pr-cost').click(); pg.keyboard.type('$4,850'); pg.click('h1'); pg.wait_for_timeout(800)
    row('CO-001').locator('td.pr-cost').click(); pg.keyboard.type('12000'); pg.click('h1'); pg.wait_for_timeout(800)
    print('costs → PR:',row('PR #01').locator('td.pr-cost').inner_text(),'| CO:',row('CO-001').locator('td.pr-cost').inner_text(),'| CO saved values:',[b for i,b in patches if i.startswith('e0000002')][-1].get('values'))
    # a selection dragged from the cost box and let go over another cell opens nothing
    row('PR #01').locator('td.pr-cost').click(); pg.wait_for_timeout(200)
    bx=row('PR #01').locator('td.pr-cost input').bounding_box(); nb=row('PR #01').locator('td.reg-num').bounding_box(); tb=row('PR #01').locator('td.col-title').bounding_box()
    pg.mouse.move(bx['x']+bx['width']-4,bx['y']+bx['height']/2); pg.mouse.down(); pg.mouse.move(tb['x']+20,tb['y']+tb['height']/2,steps=8); pg.mouse.up(); pg.wait_for_timeout(600)
    print('drag-select out of the cost box over the subject → preview opened:',pg.locator('.sheet-viewer').count()>0)
    pg.mouse.click(5,5); pg.wait_for_timeout(300)
    pg.screenshot(path='regclick.png'); print('errors:',errs); b.close()
