"""Arrange an observation's photos for print (12/1): drag to reorder, drag the corner to resize, crop, hide — the
field report's ribbon prints them so."""
from common import *
import io
from PIL import Image
def jpg(c): im=Image.new('RGB',(1200,900),c); b_=io.BytesIO(); im.save(b_,'JPEG'); return b_.getvalue()
J={'a':jpg('#6b7f6a'),'b':jpg('#8a3b2c'),'c':jpg('#2f3a52')}
V='eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1'; day=time.strftime('%Y-%m-%d')
visit={'id':V,'project_id':PROJ,'kind':'visit','visited_on':day,'visited_at':'10:00:00','title':'Walk','weather':None,'location':None,'notes':'1. Site\n  a. Cleared.','names':None,'photos':[],'photo_labels':{},'cover_photo':None,'pad_id':None,'issued_id':None,'widgets':{},'created_at':f'{day}T12:00:00Z'}
O={'id':'00000000-0000-4000-8000-000000000001','project_id':PROJ,'set_id':None,'number':1,'ref':1,'type_id':None,'sheet_id':None,'revision_id':None,'region':None,'title':'New ramps being poured ASAP','detail':'Discuss.','status':'open','trade':None,'area':None,'observed_on':day,'due_on':None,'photos':['r2:p/a.jpg','r2:p/b.jpg','r2:p/c.jpg'],'created_by':UID,'created_at':f'{day}T12:00:00Z','updated_at':f'{day}T12:00:00Z','visit_id':V,'also_on':[],'on_punch':False,'room':'Marina boat ramp','tags':[]}
extra={'site_visits':[visit],'observations':[O],'observation_types':[],'note_pads':[],'pad_marks':[],'project_people':[],'issued_forms':[]}
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); ctx=b.new_context(viewport={'width':1440,'height':1000},accept_downloads=True); install(ctx,extra); signed_in(ctx)
    def files(r):
        body=json.loads(r.request.post_data or '{}'); m=re.search(r'([abc])\.jpg',body.get('key') or ''); k=m.group(1) if m else 'a'
        r.fulfill(status=200,content_type='application/json',body=json.dumps({'url':f'https://stand-in.supabase.co/blob/{k}.jpg','key':'k','configured':True}))
    ctx.route(re.compile(r'.*/functions/v1/files.*'), files)
    ctx.route(re.compile(r'.*/blob/.*'), lambda r: r.fulfill(status=200,content_type='image/jpeg',body=J.get((r.request.url.split('/')[-1] or 'a')[:1],J['a'])))
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.click('td.p-name'); pg.wait_for_timeout(300)
    pg.goto(BASE+'#/field-notes/reports'); pg.wait_for_selector('.nb-toc button'); pg.click('.nb-toc li > button'); pg.wait_for_selector('.nb-page')
    pg.click('button:has-text("Make the field report")'); pg.wait_for_selector('.ir-obs'); pg.wait_for_timeout(1500)
    print('listed:',pg.locator('.ir-obs li').all_inner_texts())
    pg.click('.ir-obs button:has-text("Arrange")'); pg.wait_for_selector('.arr-tile'); pg.wait_for_timeout(500)
    sizes=lambda: [round(t.bounding_box()['height']) for t in pg.locator('.arr-tile').all()]
    print('tiles:',pg.locator('.arr-tile').count(),'| heights:',sizes())
    h=pg.locator('.arr-tile').first.locator('.arr-size').bounding_box(); pg.mouse.move(h['x']+8,h['y']+8); pg.mouse.down(); pg.mouse.move(h['x']+8,h['y']+80,steps=6); pg.mouse.up(); pg.wait_for_timeout(200)
    print('first made bigger — heights:',sizes())
    pg.locator('.arr-tile').nth(1).hover(); pg.locator('.arr-tile').nth(1).locator('button:has-text("Hide")').click()
    pg.locator('.arr-tile').nth(2).hover(); pg.locator('.arr-tile').nth(2).locator('button:has-text("Crop")').click(); pg.wait_for_selector('.pcrop-stage')
    g=pg.locator('.pcrop-grip.g-e').bounding_box(); pg.mouse.move(g['x']+4,g['y']+4); pg.mouse.down(); pg.mouse.move(g['x']-150,g['y']+4,steps=5); pg.mouse.up()
    pg.click('.pcrop button:has-text("Done")'); pg.wait_for_timeout(200)
    t0=pg.locator('.arr-tile').nth(2).bounding_box(); t1=pg.locator('.arr-tile').nth(0).bounding_box()
    pg.mouse.move(t0['x']+t0['width']/2,t0['y']+t0['height']/2); pg.mouse.down(); pg.mouse.move(t1['x']+5,t1['y']+t1['height']/2,steps=8); pg.mouse.up(); pg.wait_for_timeout(200)
    print('after moving the cropped one first — tile widths:',[round(t.bounding_box()['width']) for t in pg.locator('.arr-tile').all()])
    pg.locator('.arr-card').screenshot(path='arrange.png')
    RW=float(pg.locator('.arr-stage').get_attribute('data-width'))
    rib=pg.locator('.arr-ribbon').bounding_box(); onscreen=[(round(t.bounding_box()['width']/ (rib['width']/RW)),round(t.bounding_box()['height']/(rib['width']/RW))) for t in pg.locator('.arr-tile:not(.off)').all()]
    print('ribbon width on screen = the printed width', RW, 'pt | shown pictures in points:', onscreen)
    before=pg.locator('.pf-pages img').first.get_attribute('src') if pg.locator('.pf-pages img').count() else None
    pg.click('.arr-card button:has-text("Done")'); pg.wait_for_timeout(2500)
    after=pg.locator('.pf-pages img').first.get_attribute('src') if pg.locator('.pf-pages img').count() else None
    print('page preview drawn again after arranging:', before is not None and before!=after)
    with pg.expect_download(timeout=40000) as d: pg.click('button:has-text("Issue & download")')
    import fitz
    doc=fitz.open(d.value.path()); pg1=doc[0]
    imgs=[(round(r.width),round(r.height)) for x in pg1.get_images() for r in pg1.get_image_rects(x[0])]
    print('printed pictures (w×h pt):',imgs)
    pg1.get_pixmap(dpi=80).save('arrange_pdf.png')
    print('errors:',errs); b.close()
