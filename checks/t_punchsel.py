"""Punch items, several at once (12/1): Ctrl/⌘-click and Shift-click choose; right-click for Copy, Cut, Paste, Delete;
paste into another list (copy makes new items, cut moves them); bulk delete asks first."""
import sys; sys.argv=sys.argv[:1]
exec(open('t_punch.py').read().split('\nwith sync_playwright')[0])
A='aaaaaaaa-0000-4000-8000-000000000001'; B='aaaaaaaa-0000-4000-8000-000000000002'
state['visits']=[{'id':A,'project_id':PROJ,'kind':'punch','visited_on':'2026-12-01','title':'List A','widgets':{},'created_by':UID,'created_at':'2026-12-01T10:00:00Z','updated_at':'2026-12-01T10:00:00Z'},
                 {'id':B,'project_id':PROJ,'kind':'punch','visited_on':'2026-11-30','title':'List B','widgets':{},'created_by':UID,'created_at':'2026-11-30T10:00:00Z','updated_at':'2026-11-30T10:00:00Z'}]
def mk(n,t,room,v): o=ob(n,t,room=room,visit_id=v); o['created_at']=f'2026-12-01T10:{n:02d}:00Z'; return o
state['obs']=[mk(1,'Alpha','Lobby',A),mk(2,'Bravo','Lobby',A),mk(3,'Charlie','Lobby',A),mk(4,'Delta','Roof',A),mk(5,'Echo','Roof',A)]
dels=[]
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); ctx=b.new_context(viewport={'width':1300,'height':950}); install(ctx,extra); signed_in(ctx)
    def odel(route):
        if route.request.method=='DELETE':
            ids=re.findall(r'[0-9a-f]{8}-[0-9a-f-]{27}',route.request.url); dels.extend(ids); state['obs']=[o for o in state['obs'] if o['id'] not in ids]; return route.fulfill(status=204,body='')
        route.fallback()
    ctx.route(re.compile(r'.*/rest/v1/observations.*'),odel)
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.locator('td.p-name, .p-card').first.click(); pg.wait_for_timeout(400)
    pg.goto(BASE+'#/field-notes/punch'); pg.wait_for_selector('.pb-list'); pg.locator('.pb-list:has-text("List A")').click(); pg.wait_for_selector('.pb-item'); pg.wait_for_timeout(500)
    it=lambda t: pg.locator(f'.pb-item:has-text("{t}") .pb-item-main')
    it('Alpha').click(modifiers=['Control']); it('Delta').click(modifiers=['Shift']); pg.wait_for_timeout(200)
    print('ctrl Alpha, shift Delta → chosen:',pg.locator('.pb-item.chosen .pb-item-t').all_inner_texts(),'| bar:',pg.locator('.pb-selbar > span').inner_text(),'| no item opened:',pg.locator('.obs-form').count()==0)
    it('Bravo').click(modifiers=['Control']); pg.wait_for_timeout(100); print('ctrl Bravo takes it off:',pg.locator('.pb-item.chosen .pb-item-t').all_inner_texts())
    pg.locator('.pb-item:has-text("Charlie")').click(button='right'); pg.wait_for_selector('.obs-menu'); print('menu:',pg.locator('.obs-menu button').all_inner_texts())
    pg.click('.obs-menu button:has-text("Copy")'); pg.wait_for_timeout(200)
    # Paste into List B.
    pg.goto(BASE+'#/field-notes/punch'); pg.wait_for_selector('.pb-list'); pg.locator('.pb-list:has-text("List B")').click(); pg.wait_for_selector('.pb-page'); pg.wait_for_timeout(400)
    pg.locator('.pb-paper').click(button='right',position={'x':20,'y':300}); pg.wait_for_selector('.obs-menu'); print('page menu paste:',pg.locator('.obs-menu button').first.inner_text())
    pg.locator('.obs-menu button').first.click(); pg.wait_for_timeout(1200)
    print('List B after paste (copies):',[l.inner_text().replace('\n',' ') for l in pg.locator('.pb-item-line').all()],'| originals still on A:',sum(1 for o in state['obs'] if o['visit_id']==A))
    # Cut Echo from A and paste into B: it moves.
    pg.goto(BASE+'#/field-notes/punch'); pg.wait_for_selector('.pb-list'); pg.locator('.pb-list:has-text("List A")').click(); pg.wait_for_selector('.pb-item'); pg.wait_for_timeout(400)
    pg.locator('.pb-item:has-text("Echo")').click(button='right'); pg.click('.obs-menu button:has-text("Cut")')
    pg.goto(BASE+'#/field-notes/punch'); pg.wait_for_selector('.pb-list'); pg.locator('.pb-list:has-text("List B")').click(); pg.wait_for_selector('.pb-item'); pg.wait_for_timeout(400)
    pg.keyboard.press('Control+v'); pg.wait_for_timeout(1200)
    echo=[o for o in state['obs'] if o['title']=='Echo']
    print('Ctrl+V of a cut: Echo now on list',('B' if echo and echo[0]['visit_id']==B else echo and echo[0]['visit_id']),'| copies of it:',len(echo))
    # Bulk delete on B: choose all, Delete.
    pg.locator('.pb-item').first.click(button='right'); pg.click('.obs-menu button:has-text("Choose all")'); pg.wait_for_timeout(100)
    pg.keyboard.press('Delete'); pg.wait_for_selector('.take-card'); print('asks:',pg.inner_text('.take-card h3'))
    pg.click('.take-card .take-remove'); pg.wait_for_timeout(1500)
    print('deleted:',len(dels),'| left on B:',pg.locator('.pb-item').count(),'| A untouched:',sorted(o['title'] for o in state['obs'] if o['visit_id']==A))
    print('errors:',errs); b.close()
