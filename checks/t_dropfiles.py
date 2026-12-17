"""Documentation photos: photographs dragged in from the computer's files (Jacob, 12/17) are added to the page; the
zone lights while they are over it; a file that isn't a photograph is turned away; a file let go elsewhere on the page
doesn't replace the app."""
from common import *
from t_touch import pad, visit
import json, re, base64
pv=dict(visit); pv['photos']=[]; pv['photo_labels']={}
patches=[]
def patch(r):
    row=json.loads(r.post_data); patches.append(row); pv.update(row); return [pv]
ex={'site_visits':lambda r:[pv],'PATCH:site_visits':patch,'note_pads':[pad],'pad_marks':[],'observations':[],'observation_types':[]}
jpg=open('site.jpg','rb').read()
B64=base64.b64encode(jpg).decode()
DROP="""async ([sel, files, kind]) => {
  const el = document.querySelector(sel)
  const dt = new DataTransfer()
  for (const [name, type, b64] of files) {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
    dt.items.add(new File([bytes], name, { type }))
  }
  const fire = (t) => el.dispatchEvent(new DragEvent(t, { bubbles: true, cancelable: true, dataTransfer: dt }))
  fire('dragenter'); fire('dragover')
  if (kind === 'hover') return document.querySelector('.nb-drop-say') ? document.querySelector('.nb-drop-say').textContent : null
  const kept = !fire('drop')
  return kept
}"""
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); ctx=b.new_context(viewport={'width':1300,'height':950}); install(ctx,ex); signed_in(ctx)
    ctx.route(re.compile(r'.*/functions/v1/files.*'), lambda r: r.fulfill(status=200,content_type='application/json',body=json.dumps({'url':'https://stand-in.supabase.co/blob/site.jpg','configured':True})))
    ctx.route(re.compile(r'.*/blob/.*'), lambda r: r.fulfill(status=200,content_type='image/jpeg',body=jpg))
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.locator('.p-name').first.click(); pg.wait_for_timeout(400)
    pg.goto(BASE+'#/field-notes/reports'); pg.locator('.nb-toc li button').first.click(); pg.wait_for_selector('.nb-z-photos'); pg.wait_for_timeout(500)
    print('empty says:', pg.locator('.nb-z-photos .nb-none').inner_text())
    pg.evaluate(DROP, ['.nb-z-photos', [['IMG_0412.jpg','image/jpeg',B64]], 'hover']); pg.wait_for_timeout(150)
    print('while over the zone:', pg.locator('.nb-drop-say').inner_text(), '| lit:', pg.locator('.nb-z-photos.nb-dropping').count()==1)
    pg.locator('.nb-z-photos').screenshot(path='dropfiles_hover.png')
    pg.evaluate("document.querySelector('.nb-z-photos').dispatchEvent(new DragEvent('dragleave',{bubbles:true,dataTransfer:(()=>{const d=new DataTransfer();d.items.add(new File(['x'],'a.jpg',{type:'image/jpeg'}));return d})()}))"); pg.wait_for_timeout(100)
    print('dragged away again: unlit', pg.locator('.nb-dropping').count()==0)
    print('dropped two photos and a PDF, default prevented:', pg.evaluate(DROP, ['.nb-z-photos', [['IMG_0412.jpg','image/jpeg',B64],['IMG_0413.JPG','',B64],['spec.pdf','application/pdf','JVBERg==']], 'drop']))
    pg.wait_for_function("document.querySelectorAll('.nb-shot').length===2", timeout=20000)
    for _ in range(40):
        if [x for x in patches if x.get('photos')]: break
        pg.wait_for_timeout(250)
    print('on the page:', pg.locator('.nb-shot').count(), 'photos | saved to the page:', len([x for x in patches if x.get('photos')][-1]['photos']), '| zone unlit:', pg.locator('.nb-dropping').count()==0)
    print('a PDF alone is turned away:', pg.evaluate(DROP, ['.nb-z-photos', [['spec.pdf','application/pdf','JVBERg==']], 'drop']), '|', pg.locator('.notice, .nb-trouble').first.inner_text()[:80] if pg.locator('.notice, .nb-trouble').count() else 'no message shown')
    print('let go on the notes, not the photos: browser kept from opening it:', pg.evaluate(DROP, ['.nb-z-notes', [['IMG_0414.jpg','image/jpeg',B64]], 'drop']), '| still 2 photos:', pg.locator('.nb-shot').count()==2)
    print('errors:', errs); b.close()
