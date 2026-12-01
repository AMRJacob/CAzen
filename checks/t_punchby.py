"""Punch list (12/1): show only the items one person made ("Made by")."""
import sys; sys.argv=sys.argv[:1]
exec(open('t_punch.py').read().split('\nwith sync_playwright')[0])
A='aaaaaaaa-0000-4000-8000-000000000001'; U2='11111111-1111-4111-8111-111111111112'
state['visits']=[{'id':A,'project_id':PROJ,'kind':'punch','visited_on':'2026-12-01','title':'List A','widgets':{},'created_by':UID,'created_at':'2026-12-01T10:00:00Z','updated_at':'2026-12-01T10:00:00Z'}]
def mk(n,t,by): o=ob(n,t,room='Lobby',visit_id=A,created_by=by); o['created_at']=f'2026-12-01T10:{n:02d}:00Z'; return o
state['obs']=[mk(1,'Alpha',UID),mk(2,'Bravo',U2),mk(3,'Charlie',U2),mk(4,'Delta',UID),mk(5,'Echo',U2)]
extra['project_people_on']=[{'user_id':UID,'email':'tester@example.com','full_name':'Test Architect','role':'architect','last_seen':None},{'user_id':U2,'email':'lauren@example.com','full_name':'Lauren Example','role':'architect','last_seen':None}]
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); ctx=b.new_context(viewport={'width':1300,'height':950}); install(ctx,extra); signed_in(ctx)
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.locator('td.p-name, .p-card').first.click(); pg.wait_for_timeout(400)
    pg.goto(BASE+'#/field-notes/punch'); pg.wait_for_selector('.pb-list'); pg.locator('.pb-list').first.click(); pg.wait_for_selector('.pb-item'); pg.wait_for_timeout(800)
    print('choices:',pg.locator('.pb-by option').all_inner_texts())
    pg.select_option('.pb-by',label=[o for o in pg.locator('.pb-by option').all_inner_texts() if 'Lauren' in o][0]); pg.wait_for_timeout(300)
    print('Lauren\'s:',pg.locator('.pb-item-t').all_inner_texts(),'| numbers kept:',[l.inner_text().split('\n')[0] for l in pg.locator('.pb-item-line').all()],'| no dragging while narrowed:',pg.locator('.pb-grip').count()==0)
    pg.reload(); pg.wait_for_selector('.pb-item'); pg.wait_for_timeout(500); print('remembered:',pg.locator('.pb-item-t').all_inner_texts())
    print('errors:',errs); b.close()
