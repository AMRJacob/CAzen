"""Titles in the firm's colour (12/1): a punch list's name and a field-notes page's title use the firm's accent."""
import sys; sys.argv=sys.argv[:1]
exec(open('t_punch.py').read().split('\nwith sync_playwright')[0])
FIX['firms'][0]['accent_color']='#c8102e'
V='aaaaaaaa-0000-4000-8000-000000000001'
state['visits']=[{'id':V,'project_id':PROJ,'kind':'punch','visited_on':'2026-12-01','title':'Final walk','widgets':{},'created_by':UID,'created_at':'2026-12-01T10:00:00Z','updated_at':'2026-12-01T10:00:00Z'},
  {'id':'bbbbbbbb-0000-4000-8000-000000000001','project_id':PROJ,'kind':'visit','visited_on':'2026-12-01','visited_at':None,'title':'Roof walk','weather':None,'notes':'','names':'','photos':[],'photo_labels':{},'cover_photo':None,'pad_id':None,'issued_id':None,'location':None,'widgets':{},'group_id':None,'group_name':None,'created_at':'2026-12-01T09:00:00Z'}]
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); ctx=b.new_context(viewport={'width':1300,'height':900}); install(ctx,extra); signed_in(ctx)
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.locator('td.p-name, .p-card').first.click(); pg.wait_for_timeout(400)
    pg.goto(BASE+'#/field-notes/punch'); pg.wait_for_selector('.pb-list'); pg.locator('.pb-list').first.click(); pg.wait_for_selector('.pb-name')
    print('punch list name colour:',pg.evaluate("getComputedStyle(document.querySelector('.pb-name')).color"))
    pg.goto(BASE+'#/field-notes/reports'); pg.wait_for_selector('.nb-toc li'); pg.locator('.nb-toc li > button').first.click(); pg.wait_for_selector('.nb-title')
    print('field report page title colour:',pg.evaluate("getComputedStyle(document.querySelector('.nb-title')).color"),'(firm accent #c8102e = rgb(200, 16, 46))')
    print('errors:',errs); b.close()
