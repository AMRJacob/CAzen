"""Documentation photos (12/18): right-click → Hide from field report fades it and saves it with the page;
Show in field report brings it back; the preview size is chosen from the same menu or the block's title menu."""
from common import *
from t_touch import pad, visit
import json, re
pv=dict(visit); pv['photos']=['r2:'+PROJ+'/photos/%s.jpg'%n for n in ('A','B','C')]; pv['photo_labels']={}
patches=[]
def patch(r):
    row=json.loads(r.post_data); patches.append(row); pv.update(row); return [pv]
ex={'site_visits':lambda r:[pv],'PATCH:site_visits':patch,'note_pads':[pad],'pad_marks':[],'observations':[],'observation_types':[]}
jpg=open('site.jpg','rb').read()
def run(phone):
    with sync_playwright() as p:
        b=p.chromium.launch(channel='chrome'); ctx=b.new_context(**(PHONE if phone else dict(viewport={'width':1300,'height':950}))); install(ctx,ex); signed_in(ctx)
        ctx.route(re.compile(r'.*/functions/v1/files.*'), lambda r: r.fulfill(status=200,content_type='application/json',body=json.dumps({'url':'https://stand-in.supabase.co/blob/site.jpg','configured':True})))
        ctx.route(re.compile(r'.*/blob/site\.jpg'), lambda r: r.fulfill(status=200,content_type='image/jpeg',body=jpg))
        pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        pg.add_init_script("try{localStorage.setItem('cazen.visits.widgets','1')}catch(e){}")
        pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.locator('.p-name').first.click(); pg.wait_for_timeout(400)
        pg.goto(BASE+'#/field-notes/reports'); pg.locator('.nb-toc li button').first.click(); pg.wait_for_selector('.nb-page'); pg.wait_for_timeout(600)
        if not pg.locator('.nb-gallery').first.is_visible():
            t=pg.locator('[role=tab]:has-text("Photo"), .pg-tab:has-text("Photo"), button:has-text("Photos")').first
            if t.count(): t.click(); pg.wait_for_timeout(400)
        g=pg.locator('.nb-gallery'); g.scroll_into_view_if_needed(); pg.wait_for_selector('.nb-shot img'); pg.wait_for_timeout(300)
        shot=lambda i: pg.locator('.nb-shot').nth(i)
        shot(1).click(button='right'); pg.wait_for_selector('.nbd-menu')
        print('menu:', pg.locator('.nbd-menu button').all_inner_texts())
        pg.click('.nbd-menu button:has-text("Hide from field report")'); pg.wait_for_timeout(400)
        op=pg.evaluate("getComputedStyle(document.querySelectorAll('.nb-shot')[1].querySelector('img')).opacity")
        print('hidden: faded', op, '| tag:', shot(1).locator('.nb-shot-off').inner_text(), '| saved:', [(x.get('widgets') or {}).get('_hidden') for x in patches if 'widgets' in x][-1:])
        w0=shot(0).bounding_box()['width']
        shot(0).click(button='right'); pg.click('.nbd-menu button:has-text("Large")'); pg.wait_for_timeout(300)
        print('large previews:', pg.locator('.nb-gallery.shots-large').count(), '| width', round(w0), '→', round(shot(0).bounding_box()['width']), '| kept:', pg.evaluate("localStorage.getItem('cazen.nb.shotSize')"))
        shot(1).click(button='right'); print('menu now:', pg.locator('.nbd-menu button').all_inner_texts()[0]); pg.click('.nbd-menu button:has-text("Show in field report")'); pg.wait_for_timeout(300)
        print('shown again:', pg.locator('.nb-shot.off-report').count()==0, '| saved:', [(x.get('widgets') or {}).get('_hidden') for x in patches if 'widgets' in x][-1:])
        shot(2).click(button='right'); pg.click('.nbd-menu button:has-text("Hide from field report")'); pg.click('.nbd-menu-back', position={'x':5,'y':5}) if pg.locator('.nbd-menu-back').count() else None
        pg.screenshot(path='hidephoto.png')
        print('  errors:',errs); b.close()
run(False)
