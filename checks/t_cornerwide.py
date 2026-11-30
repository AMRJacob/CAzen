"""Corner menus on a desktop: each open bar fits its labels on one line, none overlapping, inside the window."""
from common import *
import json
V=lambda i,d: {'id':'cccccccc-cccc-4ccc-8ccc-ccccccccc00%d'%i,'project_id':PROJ,'kind':'visit','visited_on':d,'visited_at':d+'T15:00:00Z','title':'Walk %d'%i,'weather':None,'names':'','notes':'','photos':[],'photo_labels':{},'pad_id':None,'issued_id':None,'location':None,'created_by':UID,'created_at':d+'T15:00:00Z'}
def audit(pg,sel,name,shot):
    pg.click(f'{sel} .nb-menu-mark, {sel} .padmenu-mark'); pg.wait_for_timeout(500)
    bar=pg.locator(sel).bounding_box(); w=pg.viewport_size['width']
    items=pg.locator(f'{sel} .nb-menu-spot:visible, {sel} .padbar > button:visible')
    boxes=[items.nth(i).bounding_box() for i in range(items.count())]
    wraps=pg.evaluate(f"""[...document.querySelectorAll('{sel} .nb-menu-spot')].filter(b=>b.offsetParent).map(b=>{{const s=[...b.childNodes].find(n=>n.nodeType===3||n.tagName==='SPAN');const r=document.createRange();r.selectNodeContents(b);return {{t:b.innerText.trim(),overflow:b.scrollWidth>b.clientWidth+1}}}})""")
    overlap=any(boxes[i]['x']+boxes[i]['width']>boxes[i+1]['x']+0.5 for i in range(len(boxes)-1))
    inside=all(bx['x']+bx['width']<=bar['x']+bar['width']+0.5 for bx in boxes)
    print(f"{name}: bar {round(bar['width'])} px of {w} | items {[x['t'].replace(chr(10),' ') for x in wraps] or items.count()} | overlap {overlap} | text overflows {[x['t'] for x in wraps if x['overflow']]} | all inside bar {inside}")
    pg.locator(sel).screenshot(path=shot)
with sync_playwright() as p:
    b=p.chromium.launch()
    for vw in (1600,1024):
        store=[V(1,'2026-11-18'),V(2,'2026-11-19')]
        ctx=b.new_context(viewport={'width':vw,'height':900}); install(ctx,{'site_visits':lambda r: store,'note_pads':[],'pad_marks':[],'observations':[],'POST:site_visits':lambda r: json.loads(r.post_data)}); signed_in(ctx)
        pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.locator('td.p-name').first.click(); pg.wait_for_selector('.overview'); pg.goto(BASE+'#/field-notes/reports'); pg.wait_for_selector('.nb-toc li >> nth=1'); pg.wait_for_timeout(400)
        audit(pg,'.nb-menu-contents',f'{vw} contents',f'corner_contents_{vw}.png')
        pg.goto(BASE+'#/field-notes'); pg.goto(BASE+'#/field-notes/reports'); pg.wait_for_selector('.nb-toc li >> nth=1'); pg.wait_for_timeout(300); pg.locator('.nb-toc li').first.click(); pg.wait_for_selector('.nb-page'); pg.wait_for_timeout(600)
        audit(pg,'.nb-menu:not(.nb-menu-contents)',f'{vw} page',f'corner_page_{vw}.png')
        # Arrange: its own menu stays open
        pg.click('.nb-menu:not(.nb-menu-contents) .nb-menu-mark'); pg.wait_for_timeout(400); pg.click('.nb-menu-spot:has-text("Arrange")'); pg.wait_for_timeout(600)
        m=pg.locator('.nb-menu-arrange'); bx=m.bounding_box(); its=pg.locator('.nb-menu-arrange .nb-menu-spot:visible'); bs=[its.nth(i).bounding_box() for i in range(its.count())]
        print(f"{vw} arrange: bar {round(bx['width'])} | items {its.all_inner_texts()} | overlap {any(bs[i]['x']+bs[i]['width']>bs[i+1]['x']+0.5 for i in range(len(bs)-1))} | inside {all(b2['x']+b2['width']<=bx['x']+bx['width']+0.5 for b2 in bs)}")
        m.screenshot(path=f'corner_arrange_{vw}.png'); pg.click('.nb-menu-arrange .nb-menu-spot:has-text("Discard")'); pg.wait_for_timeout(400)
        # the sketch pad
        pg.click('.nb-menu:not(.nb-menu-contents) .nb-menu-mark'); pg.wait_for_timeout(400); pg.click('.nb-menu-spot:has-text("Sketch")'); pg.wait_for_selector('.padmenu'); pg.wait_for_timeout(800)
        pg.click('.padmenu .padmenu-mark'); pg.wait_for_timeout(500)
        m=pg.locator('.padmenu'); bx=m.bounding_box(); its=pg.locator('.padbar > *:visible'); bs=[its.nth(i).bounding_box() for i in range(its.count())]
        print(f"{vw} pad: bar {round(bx['width'])} | items {its.count()} | overlap {any(bs[i]['x']+bs[i]['width']>bs[i+1]['x']+0.5 for i in range(len(bs)-1))} | inside {all(b2['x']+b2['width']<=bx['x']+bx['width']+0.5 for b2 in bs)}")
        m.screenshot(path=f'corner_pad_{vw}.png')
        print('   errors:',errs); ctx.close()
    b.close()
