"""Hide a project until it is needed: right-click it on Projects, Hide; a button under the list shows the hidden ones; bring one back."""
from common import *
P2='44444444-4444-4444-8444-444444444444'
rows=[dict(FIX['projects'][0],hidden_in=[]), dict(FIX['projects'][0],id=P2,number='2502',name='Design-phase School',hidden_in=['archmgmt'])]
patches=[]
def patch(req):
    i=re.search(r'id=eq\.([0-9a-f-]+)',req.url).group(1); body=json.loads(req.post_data); patches.append((i,body))
    for r in rows:
        if r['id']==i: r.update(body)
    return []
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); ctx=b.new_context(viewport={'width':1440,'height':900})
    install(ctx,{'projects':lambda r: rows,'PATCH:projects':patch,'plans':[]}); signed_in(ctx)
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office')
    print('listed at first:',pg.locator('table.projects tbody tr').count(),'| show-hidden button:',pg.locator('.p-hidden-toggle').count())
    pg.locator('td.p-name',has_text='Design-phase School').click(button='right'); pg.wait_for_selector('.take-card')
    print('right-click opens the card with Hide:',pg.locator('.take-hide').inner_text().split('\n')[0])
    pg.locator('.take-hide').click(); pg.wait_for_timeout(500)
    print('saved:',patches[-1],'(archMGMT\'s own mark kept)')
    print('listed after hiding:',pg.locator('table.projects tbody tr').count(),'| button says:',pg.locator('.p-hidden-toggle').inner_text())
    pg.locator('.p-hidden-toggle button').click(); pg.wait_for_timeout(200)
    print('shown again under the list:',pg.locator('table.projects tbody tr').count(),'| tagged hidden:',pg.locator('tr.p-hidden .tag',has_text='hidden').count())
    pg.screenshot(path='hide.png')
    pg.locator('tr.p-hidden td.p-name').click(button='right'); pg.wait_for_selector('.take-card')
    print('on a hidden one the card offers:',pg.locator('.take-hide').inner_text().split('\n')[0])
    pg.locator('.take-hide').click(); pg.wait_for_timeout(500)
    print('saved:',patches[-1],'| hidden rows left:',pg.locator('tr.p-hidden').count(),'| button gone:',pg.locator('.p-hidden-toggle').count()==0)
    print('page errors:',errs)
    b.close()
