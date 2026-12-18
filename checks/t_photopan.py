"""Photo table: a photograph trimmed by its row slides within its cell (Jacob, 12/18): click opens it, a drag on the picture moves what shows, the place is kept and prints so; a photo shown whole still drags to another place."""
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
    fit=lambda i: pg.evaluate(f"(()=>{{const c=document.querySelectorAll('.psheet-cell')[{i}];const f=c.querySelector('.psheet-fit');return {{trimmed:c.classList.contains('trimmed'),top:f.style.top,left:f.style.left,h:f.style.height}}}})()")
    print('first photo before:', fit(0))
    # Its row made shorter: the photo is trimmed top and bottom.
    g=pg.locator('.psheet-rowgrip').nth(0).bounding_box()
    pg.mouse.move(g['x']+g['width']/2,g['y']+5); pg.mouse.down(); pg.mouse.move(g['x']+g['width']/2,g['y']-90,steps=8); pg.mouse.up(); pg.wait_for_timeout(300)
    f0=fit(0); print('row shorter:', f0)
    c=pg.locator('.psheet-cell .psheet-photo').first.bounding_box()
    # A plain click still opens it.
    pg.mouse.click(c['x']+c['width']/2,c['y']+c['height']/2); pg.wait_for_timeout(300)
    print('click opens the photo:', pg.locator('.pcrop').count()==1)
    if pg.locator('.pcrop').count(): pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    if pg.locator('.pcrop').count(): pg.locator('.pcrop button:has-text("Done"), .pcrop button:has-text("Cancel")').first.click(); pg.wait_for_timeout(200)
    # Dragged down: the picture slides down, its top showing.
    pg.mouse.move(c['x']+c['width']/2,c['y']+c['height']/2); pg.mouse.down(); pg.mouse.move(c['x']+c['width']/2,c['y']+c['height']/2+200,steps=10)
    print('while dragging: picture outlined', pg.locator('.psheet-cell.panning').count()==1)
    pg.mouse.up(); pg.wait_for_timeout(300)
    f1=fit(0); print('dragged down:', f1, '| top edge showing (top 0%):', f1['top'] in ('0%','-0%'), '| no editor opened:', pg.locator('.pcrop').count()==0)
    print('order unchanged:', [x.split('/')[-1] for x in pg.locator('.psheet-cell img').evaluate_all("is=>is.map(i=>i.dataset.photo)")])
    pg.locator('.psheet-page').first.screenshot(path='photopan.png')
    pg.wait_for_timeout(1200)
    saved=[x for x in state['patch'] if '_photos' in (x.get('widgets') or {})]
    print('kept with the report:', [ (i['path'].split('/')[-1], i.get('focus')) for i in saved[-1]['widgets']['_photos']['sheet']['items'] if i.get('focus')] if saved else None)
    with pg.expect_download(timeout=40000) as d: pg.click('button:has-text("Issue & download")')
    import fitz
    last=fitz.open(d.value.path())[-1]
    info=[(round(i['bbox'][1]),round(i['bbox'][3])) for i in last.get_image_info()]
    print('PDF first image top/bottom:', info[0] if info else None, '(drawn from its top: its top edge at the cell top)')
    print('errors:',errs); b.close()
