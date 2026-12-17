"""Project manual markups (Jacob, 12/17): the shared tools over a section's pages — pen, highlighter, weights,
undo/redo — saved to spec_markups by section and page. With no spec_markups table, no Mark up button."""
from common import *
import re, json
S={'section_id':'5ec00000-0000-4000-8000-000000000001','project_id':PROJ,'number':'09 30 00','title':'TILING','division':'09','is_void':False,'sort_key':None,'revision_id':'5ec00000-0000-4000-8000-000000000002','revision_index':0,'revision_label':None,'file_path':'r2:m/093000.pdf','pages':4,'issuance_id':None,'issued_on':'2026-09-01','issuance_title':'Bid set','superseded':False,'revision_count':1}
pdf=open('spec.pdf','rb').read()
def run(b, kw, table=True):
    ctx=b.new_context(**kw); install(ctx,{'current_specs':[S],'spec_sections':[],'spec_revisions':[]}); signed_in(ctx); sent=[]
    def sm(route):
        m=route.request.method
        if not table: return route.fulfill(status=404,content_type='application/json',body=json.dumps({'code':'42P01','message':'relation "public.spec_markups" does not exist'}))
        if m=='GET': return route.fulfill(status=200,content_type='application/json',body='[]')
        body=route.request.post_data; sent.append((m, json.loads(body) if body else None, route.request.url.split('?')[-1][:60]))
        return route.fulfill(status=201 if m=='POST' else 200,content_type='application/json',body='[{"id":"x"}]' if m=='DELETE' else '[]')
    ctx.route(re.compile(r'.*/rest/v1/spec_markups.*'),sm)
    ctx.route(re.compile(r'.*/functions/v1/files.*'), lambda r: r.fulfill(status=200,content_type='application/json',body=json.dumps({'url':'https://stand-in.supabase.co/blob/spec.pdf','configured':True})))
    ctx.route(re.compile(r'.*/blob/spec\.pdf'), lambda r: r.fulfill(status=200,content_type='application/pdf',body=pdf))
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.locator('td.p-name, .p-card').first.click(); pg.wait_for_selector('.overview'); pg.goto(BASE+'#/manual'); pg.wait_for_selector('text=TILING',timeout=10000)
    pg.locator('text=09 30 00').first.click(); pg.wait_for_selector('.ps-page canvas'); pg.wait_for_timeout(1200)
    return ctx, pg, sent, errs
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome')
    ctx,pg,sent,errs=run(b,{'viewport':{'width':1440,'height':900}},table=False)
    print('no table yet: Mark up offered:',pg.locator('.sv-bar button:has-text("Mark up")').count()); ctx.close()
    ctx,pg,sent,errs=run(b,{'viewport':{'width':1440,'height':900}})
    pg.click('.sv-bar button:has-text("Mark up")'); pg.wait_for_selector('.mk-palette')
    print('desk: palette tools:',[x.get_attribute('aria-label') for x in pg.locator('.mk-grid button').all()])
    L=pg.locator('.ps-page >> nth=0').bounding_box()
    def stroke(x0,y0,x1,y1):
        pg.mouse.move(L['x']+L['width']*x0,L['y']+L['height']*y0); pg.mouse.down()
        for k in range(1,9): pg.mouse.move(L['x']+L['width']*(x0+(x1-x0)*k/8),L['y']+L['height']*(y0+(y1-y0)*k/8))
        pg.mouse.up(); pg.wait_for_timeout(400)
    pg.click('.mk-weights .pad-nib[aria-label="Broad line"]'); stroke(0.2,0.2,0.6,0.25)
    pg.keyboard.press('h'); stroke(0.15,0.4,0.7,0.4)
    posts=[s[1] for s in sent if s[0]=='POST']
    print('saved:',[(x.get('kind'),x.get('page'),x.get('section_id')==S['section_id'],x.get('style')) for x in posts],'| no sheet_id sent:',all('sheet_id' not in x for x in posts))
    print('marks on page 1:',pg.locator('.ps-page >> nth=0').locator('.mk-svg path').count())
    n=len(sent); pg.click('.mk-foot button[aria-label="Undo"]'); pg.wait_for_timeout(400); print('undo → highlight off:',[s[0] for s in sent[n:]],'| paths:',pg.locator('.ps-page >> nth=0').locator('.mk-svg path').count())
    n=len(sent); pg.keyboard.press('Control+Shift+z'); pg.wait_for_timeout(400); print('redo → back:',[s[0] for s in sent[n:]])
    pg.screenshot(path='/tmp/manualmark_desk.png')
    pg.click('.mk-foot button[aria-label="Done"]'); pg.wait_for_timeout(300); print('Done: palette gone',pg.locator('.mk-palette').count()==0,'| marks still shown:',pg.locator('.ps-page >> nth=0').locator('.mk-svg path').count(),'| button:',pg.locator('.sv-bar button:has-text("Mark up")').inner_text())
    print('errors:',errs); ctx.close()
    ctx,pg,sent,errs=run(b,PHONE)
    pg.locator('.sv-bar button:has-text("Mark up")').click(); pg.wait_for_timeout(300); pg.click('.padmenu-mark'); pg.wait_for_timeout(400)
    print('phone: circle bar keys:',[x.get_attribute('aria-label') for x in pg.locator('.padmenu .padbar button').all()])
    pg.screenshot(path='/tmp/manualmark_phone.png'); print('errors:',errs); b.close()
