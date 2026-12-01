"""Punch list numbers (12/1): each list counts its own items from 1 and keeps them; the project number is not
shown. Contents page: right-click a punch list to delete it, with a warning."""
import sys; sys.argv=sys.argv[:1]
exec(open('t_punch.py').read().split('\nwith sync_playwright')[0])  # the same stand-in backend
V='aaaaaaaa-0000-4000-8000-00000000000'
OLD={'id':V+'1','project_id':PROJ,'kind':'punch','visited_on':'2026-11-20','title':'Pre-final walk','widgets':{'_punch':{'buildings':False,'numbers':{OBS[1]['id']:1},'last':1}},'created_by':UID,'created_at':'2026-11-20T10:00:00Z','updated_at':'2026-11-20T10:00:00Z'}
state['visits']=[OLD]; state['obs']=[{**OBS[1],'visit_id':OLD['id'],'ref':14},{**OBS[0],'ref':15}]
dels=[]
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); ctx=b.new_context(viewport={'width':1300,'height':950}); install(ctx,extra); signed_in(ctx)
    def vis(route):
        if route.request.method=='DELETE':
            ids=re.findall(r'[0-9a-f]{8}-[0-9a-f-]{27}',route.request.url); dels.extend(ids); state['visits']=[v for v in state['visits'] if v['id'] not in ids]; return route.fulfill(status=204,body='')
        route.fallback()
    ctx.route(re.compile(r'.*/rest/v1/site_visits.*'),vis)
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.locator('td.p-name, .p-card').first.click(); pg.wait_for_timeout(500)
    pg.goto(BASE+'#/field-notes/punch'); pg.wait_for_selector('.pb-new')
    # A new list: its items are 1, 2, 3 whatever their project numbers.
    pg.fill('.pb-new-row input[aria-label=Name]','Second walk'); pg.click('.pb-new-row button.primary'); pg.wait_for_selector('.pb-add')
    for t in ('Base missing','Outlet cover missing','Ceiling tile stained'):
        pg.locator('.pb-title').fill(t); pg.keyboard.press('Enter'); pg.wait_for_timeout(400)
    pg.wait_for_timeout(800)
    print('new list numbers:',pg.evaluate("[...document.querySelectorAll('.pb-item-line')].map(l=>l.innerText.replace(/\\s+/g,' '))"))
    new=[v for v in state['visits'] if v['title']=='Second walk'][0]
    print('saved on the page:',sorted(new.get('widgets',{}).get('_punch',{}).get('numbers',{}).values()),'last',new.get('widgets',{}).get('_punch',{}).get('last'))
    pg.locator('.pb-item-t',has_text='Outlet cover missing').click(); pg.wait_for_selector('.obs-form-name'); print('window heading:',pg.inner_text('.obs-form-name'))
    pg.goto(BASE+'#/field-notes/punch'); pg.wait_for_selector('.pb-lists li')
    print('lists:',pg.locator('.pb-list-name').all_inner_texts())
    pg.locator('.pb-lists li',has_text='Pre-final walk').click(button='right'); pg.wait_for_selector('.obs-menu')
    print('menu:',pg.locator('.obs-menu').inner_text().replace('\n',' | '))
    pg.click('.obs-menu-delete'); pg.wait_for_selector('.take-card'); print('warning:',pg.inner_text('.take-card h3'),'/',pg.inner_text('.take-card p')[:70])
    pg.click('.take-remove'); pg.wait_for_timeout(800)
    print('deleted:',dels==[OLD['id']],'| lists now:',pg.locator('.pb-list-name').all_inner_texts(),'| item still on observations:',any(o['id']==OBS[1]['id'] for o in state['obs']))
    pg.screenshot(path='punchnum.png'); print('errors:',errs); b.close()
