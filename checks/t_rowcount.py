"""Photo table rows by hand (Jacob, 12/18): − and + in each row's margin move one photo to or from the next row; a row whose photos change goes back to showing them whole, so a photo left alone in a shortened row isn't printed as a thin strip."""
from common import *
import io
from PIL import Image
def jpg(c): im=Image.new('RGB',(1200,900),c); b_=io.BytesIO(); im.save(b_,'JPEG'); return b_.getvalue()
J={'a':jpg('#6b7f6a'),'b':jpg('#8a3b2c'),'c':jpg('#2f3a52')}
V='eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1'; day=time.strftime('%Y-%m-%d')
visit={'id':V,'project_id':PROJ,'kind':'visit','visited_on':day,'visited_at':'10:00:00','title':'Walk','weather':None,'location':None,'notes':'1. Site\n  a. Cleared.','names':None,'photos':['r2:p/a.jpg','r2:p/b.jpg','r2:p/c.jpg'],'photo_labels':{'r2:p/c.jpg':'East wall'},'cover_photo':None,'pad_id':None,'issued_id':None,'widgets':{},'created_at':f'{day}T12:00:00Z'}
O={'id':'00000000-0000-4000-8000-000000000001','project_id':PROJ,'set_id':None,'number':1,'ref':1,'type_id':None,'sheet_id':None,'revision_id':None,'region':None,'title':'New ramps being poured ASAP','detail':'Discuss.','status':'open','trade':None,'area':None,'observed_on':day,'due_on':None,'photos':['r2:p/a.jpg','r2:p/b.jpg','r2:p/c.jpg'],'created_by':UID,'created_at':f'{day}T12:00:00Z','updated_at':f'{day}T12:00:00Z','visit_id':V,'also_on':[],'on_punch':False,'room':'Marina boat ramp','tags':[]}
state={'patch':[]}
def pv(r):
    p_=json.loads(r.post_data); state['patch'].append(p_); visit.update(p_); return []
extra={'site_visits':lambda r:[visit],'PATCH:site_visits':pv,'observations':[O],'observation_types':[],'note_pads':[],'pad_marks':[],'project_people':[],'issued_forms':[]}
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); ctx=b.new_context(viewport={'width':1440,'height':1000},accept_downloads=True); install(ctx,extra); signed_in(ctx)
    def files(r):
        body=json.loads(r.request.post_data or '{}'); m=re.search(r'([abc])\.jpg',body.get('key') or ''); k=m.group(1) if m else 'a'
        r.fulfill(status=200,content_type='application/json',body=json.dumps({'url':f'https://stand-in.supabase.co/blob/{k}.jpg','key':'k','configured':True}))
    ctx.route(re.compile(r'.*/functions/v1/files.*'), files)
    ctx.route(re.compile(r'.*/blob/.*'), lambda r: r.fulfill(status=200,content_type='image/jpeg',body=J.get((r.request.url.split('/')[-1] or 'a')[:1],J['a'])))
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.add_init_script("try{localStorage.setItem('cazen.visits.widgets','1')}catch(e){}")
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.click('td.p-name'); pg.wait_for_timeout(300)
    pg.goto(BASE+'#/field-notes/reports'); pg.wait_for_selector('.nb-toc button'); pg.click('.nb-toc li > button'); pg.wait_for_selector('.nb-page')
    pg.click('button:has-text("Make the field report")'); pg.wait_for_selector('.ir-obs, .psheet-on'); pg.wait_for_timeout(1000)
    pg.locator('.psheet-on input').check(); pg.wait_for_selector('.psheet-cell img'); pg.wait_for_timeout(800)
    pg.locator('.psheet-page').first.scroll_into_view_if_needed()
    rows=lambda: pg.evaluate("(()=>{const m={};document.querySelectorAll('.psheet-cell').forEach(c=>{const y=Math.round(c.getBoundingClientRect().top);(m[y]=m[y]||[]).push(c.querySelector('img').dataset.photo.split('/').pop()+(c.classList.contains('trimmed')?'(trimmed)':''))});return Object.keys(m).sort((a,b)=>a-b).map(k=>m[k])})()")
    print('to begin:', rows(), '| counts shown:', pg.locator('.psheet-rowcount > span').all_inner_texts())
    pg.locator('.psheet-page').first.hover(); pg.locator('.psheet-rowcount').first.locator('button').first.click(); pg.wait_for_timeout(300)
    print('− on row 1:', rows())
    pg.locator('.psheet-page').first.hover(); pg.screenshot(path='rowcount.png')
    pg.locator('.psheet-rowcount').first.locator('button').last.click(); pg.wait_for_timeout(300)
    print('+ on row 1:', rows())
    # Shortened by hand, then two sent down: the one left in the row shows whole.
    g=pg.locator('.psheet-rowgrip').nth(0).bounding_box()
    pg.mouse.move(g['x']+g['width']/2,g['y']+5); pg.mouse.down(); pg.mouse.move(g['x']+g['width']/2,g['y']-25,steps=6); pg.mouse.up(); pg.wait_for_timeout(300)
    print('row 1 shortened by hand:', rows())
    for _ in range(2): pg.locator('.psheet-page').first.hover(); pg.locator('.psheet-rowcount').first.locator('button').first.click(); pg.wait_for_timeout(300)
    print('two sent down; the one left:', rows())
    pg.wait_for_timeout(1200)
    saved=[x for x in state['patch'] if '_photos' in (x.get('widgets') or {})]
    print('kept:', [(r['ids'] and [i.split('/')[-1] for i in r['ids']], r.get('high')) for r in saved[-1]['widgets']['_photos']['sheet'].get('rows') or []] if saved else None)
    print('errors:',errs); b.close()
