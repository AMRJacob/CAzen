"""Right-click on a page block's heading (12/2: sometimes slow or no answer): the menu opens at once, on the words or
beside them along the heading's row, on a page with many observations."""
import sys; pass
from common import *
import json
pages=[{'id':f'cccccccc-cccc-4ccc-8ccc-cccccccc{i:04d}','project_id':PROJ,'kind':'visit','visited_on':f'2026-{1+i//28:02d}-{1+i%28:02d}','visited_at':'10:00:00','title':f'Walk {i}','weather':'x','names':None,'notes':'1. A\n  a. b','photos':[f'r2:p/{i}.jpg'],'photo_labels':{},'pad_id':None,'issued_id':None,'location':None,'widgets':{},'created_at':'2026-01-01T00:00:00Z'} for i in range(60)]
obs=[{'id':f'00000000-0000-4000-8000-{i:012d}','project_id':PROJ,'number':i,'ref':i,'title':f'o{i}','status':'open','observed_on':'2026-02-01','photos':[f'r2:p/o{i}.jpg'],'created_by':UID,'created_at':f'2026-0{1+i%9}-0{1+i%9}T10:00:00Z','updated_at':'2026-02-01T10:00:00Z','visit_id':pages[i%60]['id'],'also_on':[],'tags':[]} for i in range(600)]
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':1440,'height':900})
    install(ctx,{'site_visits':lambda r:pages,'note_pads':[],'pad_marks':[],'observations':obs,'observation_types':[],'project_people':[],'notebook_layouts':lambda r:None}); signed_in(ctx)
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.click('td.p-name, .p-card'); pg.wait_for_timeout(500)
    pg.goto(BASE+'#/field-notes/reports'); pg.wait_for_selector('.nb-toc li'); pg.wait_for_timeout(2500)
    pg.locator('.nb-toc li button').first.click(); pg.wait_for_timeout(3000)
    pg.evaluate("window.addEventListener('contextmenu',()=>{window.__t=performance.now();window.__m=null;const ob=new MutationObserver(()=>{if(document.querySelector('.nbd-menu')&&window.__m==null){window.__m=Math.round(performance.now()-window.__t)}});ob.observe(document.body,{subtree:true,childList:true});setTimeout(()=>ob.disconnect(),3000)},true)")
    heads=pg.locator('[data-title-menu] :is(.nb-z-top h2, .nb-z > h2)')
    print('headings:', heads.all_inner_texts())
    for i in range(heads.count()*2):
        h=heads.nth(i%heads.count()); h.scroll_into_view_if_needed(); bb=h.bounding_box()
        x=bb['x']+bb['width']/2 if i<heads.count() else bb['x']+bb['width']+60
        pg.mouse.click(x,bb['y']+bb['height']/2,button='right'); pg.wait_for_timeout(700)
        print('right-click', 'on' if i<heads.count() else 'beside', h.inner_text(), '-> menu after', pg.evaluate('window.__m'), 'ms | says:', pg.locator('.nbd-menu .nb-tear-say').inner_text() if pg.locator('.nbd-menu').count() else None)
    print(errs); b.close()
