"""Photo table arranged by hand (12/3): drag a photograph into a row of its own or into another row, drag a row's lower edge for its height; the PDF prints it so."""
from common import *
import io
from PIL import Image
def jpg(c): im=Image.new('RGB',(1200,900),c); b_=io.BytesIO(); im.save(b_,'JPEG'); return b_.getvalue()
J={'a':jpg('#6b7f6a'),'b':jpg('#8a3b2c'),'c':jpg('#2f3a52')}
V='eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1'; day=time.strftime('%Y-%m-%d')
visit={'id':V,'project_id':PROJ,'kind':'visit','visited_on':day,'visited_at':'10:00:00','title':'Walk','weather':None,'location':None,'notes':'1. Site\n  a. Cleared.','names':None,'photos':['r2:p/a.jpg','r2:p/b.jpg','r2:p/c.jpg'],'photo_labels':{'r2:p/c.jpg':'East wall'},'cover_photo':None,'pad_id':None,'issued_id':None,'widgets':{},'created_at':f'{day}T12:00:00Z'}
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
    pg.click('button:has-text("Make the field report")'); pg.wait_for_selector('.ir-obs'); pg.wait_for_timeout(1000)
    pg.locator('.psheet-on input').check(); pg.wait_for_selector('.psheet-cell img'); pg.wait_for_timeout(800)
    pg.locator('.psheet-page').first.scroll_into_view_if_needed()
    cells=lambda: pg.evaluate("[...document.querySelectorAll('.psheet-cell')].map(c=>{const r=c.getBoundingClientRect();return [c.querySelector('img').dataset.photo.slice(-5),Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)]})")
    print('before:', cells())
    # Drag "c" (the third, alone on row 2) up to the top edge of row 1: a row of its own, first.
    c=[x for x in cells() if x[0]=='c.jpg'][0]; a=[x for x in cells() if x[0]=='a.jpg'][0]
    pg.mouse.move(c[1]+c[3]/2,c[2]+c[4]/2); pg.mouse.down(); pg.mouse.move(c[1]+c[3]/2-20,c[2]+c[4]/2-30,steps=4)
    pg.mouse.move(a[1]+a[3]/2,a[2]+1,steps=6); pg.wait_for_timeout(150)
    print('while dragging: ghost', pg.locator('.psheet-ghost').count(), '| marker', pg.evaluate("(document.querySelector('.psheet-drop')||{}).className"))
    pg.screenshot(path='handrows_drag.png'); pg.mouse.up(); pg.wait_for_timeout(400)
    after=cells(); print('after:', after, '| no edit window opened:', pg.locator('.pcrop').count()==0, '| back to automatic shown:', pg.locator('.psheet-auto').count())
    print('c now first and larger than a:', after[0][0]=='c.jpg' and after[0][3]>[x for x in after if x[0]=='a.jpg'][0][3])
    # "b" dragged into c's row, after c.
    bb=[x for x in after if x[0]=='b.jpg'][0]; cc=after[0]
    pg.mouse.move(bb[1]+bb[3]/2,bb[2]+bb[4]/2); pg.mouse.down(); pg.mouse.move(bb[1]+bb[3]/2+15,bb[2]+bb[4]/2-15,steps=3)
    pg.mouse.move(cc[1]+cc[3]-5,cc[2]+cc[4]/2,steps=6); pg.mouse.up(); pg.wait_for_timeout(400)
    after=cells(); print('b into c\'s row:', [x[0] for x in after], 'same top for c and b:', after[0][2]==after[1][2])
    # Row 2 ("a", alone) made shorter by its lower edge.
    g=pg.locator('.psheet-rowgrip').nth(1).bounding_box(); h0=[x for x in after if x[0]=='a.jpg'][0][4]
    pg.mouse.move(g['x']+g['width']/2,g['y']+5); pg.mouse.down(); pg.mouse.move(g['x']+g['width']/2,g['y']-60,steps=8); pg.mouse.up(); pg.wait_for_timeout(300)
    h1=[x for x in cells() if x[0]=='a.jpg'][0][4]; print('row 2 height', h0, '->', h1)
    pg.locator('.psheet-rowgrip').nth(1).dblclick(); pg.wait_for_timeout(300)
    print('double-click: usual height again', [x for x in cells() if x[0]=='a.jpg'][0][4])
    pg.locator('.psheet-rowgrip').nth(1).hover(); pg.wait_for_timeout(200); pg.screenshot(path='handrows.png')
    order=[x[0] for x in cells()]
    with pg.expect_download(timeout=40000) as d: pg.click('button:has-text("Issue & download")')
    import fitz
    doc=fitz.open(d.value.path()); last=doc[-1]
    imgs=sorted([(round(i['bbox'][1]),round(i['bbox'][0]),round(i['bbox'][2]-i['bbox'][0])) for i in last.get_image_info()])
    print('pdf photo page images (top, left, width):', imgs, '| preview order:', order)
    print('pdf: first row has two side by side, second row one:', len(imgs)==3 and imgs[0][0]==imgs[1][0] and imgs[2][0]>imgs[0][0])
    last.get_pixmap(dpi=60).save('handrows_pdf.png')
    print('errors:',errs); b.close()
