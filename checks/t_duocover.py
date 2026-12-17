"""iPhone Duo cover display (12/17): a home-screen CAzen given a 382 pt window on the 466 pt screen (iOS 27.2) takes
the whole width; the status band at the top right is kept clear; nothing changes in Safari or on other iPhones."""
from common import *
from t_touch import pad, visit
import json
IPHONE='Mozilla/5.0 (iPhone; CPU iPhone OS 27_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148'
pv=dict(visit); pv['photos']=[]; pv['photo_labels']={}
ex={'site_visits':lambda r:[pv],'note_pads':[pad],'pad_marks':[],'observations':[],'observation_types':[]}
def run(label, standalone, screen, window):
    with sync_playwright() as p:
        b=p.chromium.launch(channel='chrome')
        ctx=b.new_context(viewport=window, screen=screen, is_mobile=True, has_touch=True, device_scale_factor=3, user_agent=IPHONE); install(ctx,ex); signed_in(ctx)
        if standalone: ctx.add_init_script("Object.defineProperty(navigator,'standalone',{get:()=>true})")
        pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.locator('.p-card, td.p-name').first.tap(); pg.wait_for_timeout(400)
        pg.goto(BASE+'#/field-notes/reports'); pg.locator('.nb-toc li button').first.tap(); pg.wait_for_timeout(1200)
        st=pg.evaluate("({inner:innerWidth, cover:document.documentElement.classList.contains('duo-cover'), vp:document.querySelector('meta[name=viewport]').content})")
        tabs=pg.locator('.nb-tabs').first.bounding_box() if pg.locator('.nb-tabs').count() else None
        print(label,'|',st,'| tabs right edge:',round(tabs['x']+tabs['width']) if tabs else None)
        pg.screenshot(path=f"duo_{label.split()[0]}.png"); print('  errors:',errs); b.close(); return st,tabs
st,tabs=run('cover home-screen app', True, {'width':466,'height':678}, {'width':382,'height':678})
print('  takes the width:', st['inner']==466, '| tabs stop short of the status band (<= 466-84):', tabs and tabs['x']+tabs['width']<=466-84+1)
run('safari (not home-screen)', False, {'width':466,'height':678}, {'width':382,'height':678})
run('other iPhone home-screen', True, {'width':430,'height':932}, {'width':430,'height':932})
