"""Photo table arranged by hand (12/3): drag a photograph into a row of its own or into another row, drag a row's lower edge for its height; the PDF prints it so."""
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
    def open_report():
        pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.click('td.p-name'); pg.wait_for_timeout(300)
        pg.goto(BASE+'#/field-notes/reports'); pg.wait_for_selector('.nb-toc button'); pg.click('.nb-toc li > button'); pg.wait_for_selector('.nb-page')
        pg.click('button:has-text("Make the field report")'); pg.wait_for_selector('.ir-obs'); pg.wait_for_timeout(1000)
    open_report()
    pg.locator('.psheet-on input').check(); pg.wait_for_selector('.psheet-cell img'); pg.wait_for_timeout(800)
    pg.locator('.psheet-page').first.scroll_into_view_if_needed()
    cells=lambda: pg.evaluate("[...document.querySelectorAll('.psheet-cell')].map(c=>{const r=c.getBoundingClientRect();return [c.querySelector('img').dataset.photo.slice(-5),Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)]})")
    def spans():
        page=pg.locator('.psheet-page').first.bounding_box(); ppp=page['width']/612; L=page['x']+40*ppp; R=page['x']+page['width']-40*ppp
        rows={}
        for c in cells(): rows.setdefault(c[2],[]).append(c)
        return all(abs(min(x[1] for x in r)-L)<2.5 and abs(max(x[1]+x[3] for x in r)-R)<2.5 for r in rows.values())
    print('before:', cells(), '| every row margin to margin:', spans())
    c=[x for x in cells() if x[0]=='c.jpg'][0]; a=[x for x in cells() if x[0]=='a.jpg'][0]
    pg.mouse.move(c[1]+c[3]/2,c[2]+c[4]/2); pg.mouse.down(); pg.mouse.move(c[1]+c[3]/2-20,c[2]+c[4]/2-30,steps=4)
    pg.mouse.move(a[1]+a[3]/2,a[2]+1,steps=6); pg.wait_for_timeout(150)
    print('while dragging: ghost', pg.locator('.psheet-ghost').count(), '| marker', pg.evaluate("(document.querySelector('.psheet-drop')||{}).className"))
    pg.mouse.up(); pg.wait_for_timeout(400)
    after=cells(); print('c into a row of its own, first:', [x[0] for x in after], '| no edit window:', pg.locator('.pcrop').count()==0, '| margin to margin:', spans())
    # Its row made shorter: still across the page, the photo trimmed.
    g=pg.locator('.psheet-rowgrip').nth(0).bounding_box(); h0=cells()[0][4]
    pg.mouse.move(g['x']+g['width']/2,g['y']+5); pg.mouse.down(); pg.mouse.move(g['x']+g['width']/2,g['y']-80,steps=8); pg.mouse.up(); pg.wait_for_timeout(300)
    print('row 1 height', h0, '->', cells()[0][4], '| still margin to margin:', spans())
    pg.screenshot(path='handrows.png')
    order=[x[0] for x in cells()]; pg.wait_for_timeout(4000); print('patches seen:', [list(p_.keys()) for p_ in state['patch']], pg.evaluate("localStorage.getItem('cazen.visits.widgets')"))
    saved=[p_ for p_ in state['patch'] if '_photos' in (p_.get('widgets') or {})]
    print('saved with the report:', len(saved)>0, '| rows saved:', saved[-1]['widgets']['_photos']['sheet'].get('rows') if saved else None)
    with pg.expect_download(timeout=40000) as d: pg.click('button:has-text("Issue & download")')
    import fitz
    doc=fitz.open(d.value.path()); last=doc[-1]
    imgs=[(round(i['bbox'][0]),round(i['bbox'][2])) for i in last.get_image_info()]
    print('pdf images left/right edges (clip cuts them to the cells):', imgs)
    last.get_pixmap(dpi=60).save('handrows_pdf.png')
    b.close()
    # Another computer: nothing on this device, the arrangement comes from the report.
    b=p.chromium.launch(channel='chrome'); ctx=b.new_context(viewport={'width':1440,'height':1000},accept_downloads=True); install(ctx,extra); signed_in(ctx)
    ctx.route(re.compile(r'.*/functions/v1/files.*'), files)
    ctx.route(re.compile(r'.*/blob/.*'), lambda r: r.fulfill(status=200,content_type='image/jpeg',body=J.get((r.request.url.split('/')[-1] or 'a')[:1],J['a'])))
    pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.add_init_script("try{localStorage.setItem('cazen.visits.widgets','1')}catch(e){}")
    open_report(); pg.wait_for_selector('.psheet-cell img'); pg.wait_for_timeout(800)
    print('another device: table on', pg.locator('.psheet-on input').is_checked(), '| order', [x[0] for x in cells()], '| same as arranged:', [x[0] for x in cells()]==order, '| back-to-automatic shown:', pg.locator('.psheet-auto').count())
    print('errors:',errs); b.close()
