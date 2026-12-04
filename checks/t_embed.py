"""The meeting-notes book framed in archMGMT: no CAzen around it, the project from the address, and archMGMT's extras (milestone link, Team names, Make task)."""
from common import *
T_MS='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1'; T_SH='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2'; P_ST='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1'
OTHER='55555555-5555-4555-8555-555555555555'
state={'visits':[],'tasks':[],'patches':[]}
def post_visit(req):
    row=json.loads(req.post_data); state['visits']=[v for v in state['visits'] if v['id']!=row['id']]+[row]; return []
def visits(req):
    if 'select=task_id' in req.url: return {'task_id':None}
    k=re.search(r'kind=eq\.(\w+)',req.url); return [v for v in state['visits'] if not k or v['kind']==k.group(1)]
def tasks(req):
    return [{'id':T_MS,'title':'Owner SD review','kind':'task','is_milestone':True,'due_date':'2027-01-31','phase_id':None},{'id':T_SH,'title':'Cover sheet','kind':'sheet','is_milestone':False,'due_date':'2026-12-21','phase_id':None}]
def post_task(req): state['tasks'].append(json.loads(req.post_data)); return []
people_arch=[{'id':P_ST,'name':'Kate East','email':'kate@example.org','kind':'staff','company':None,'active':True}]
def projects(req):
    if 'select=team' in req.url: return {'team':[P_ST]}
    return FIX['projects']+[dict(FIX['projects'][0],id=OTHER,number='2599',name='Another Job')]
extra={'projects':projects,'project_people':[],'observations':[],'observation_types':[],'site_visits':visits,'POST:site_visits':post_visit,
 'tasks':tasks,'POST:tasks':post_task,'phases':[{'id':'c'*8+'-cccc-4ccc-8ccc-cccccccccccc','start_date':'2026-01-01','end_date':'2027-12-31'}],'people':people_arch}
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); ctx=b.new_context(viewport={'width':1300,'height':900}); install(ctx,extra); signed_in(ctx)
    def patch(route):
        req=route.request
        if req.method=='PATCH':
            state['patches'].append(json.loads(req.post_data)); return route.fulfill(status=204,body='')
        route.fallback()
    ctx.route(re.compile(r'.*/rest/v1/site_visits.*'),patch)
    ctx.add_init_script("try{if(!localStorage.getItem('cazen.currentProject'))localStorage.setItem('cazen.currentProject','%s')}catch(e){}"%OTHER)
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE+'?embed=archmgmt&project='+PROJ+'#/field-notes/meetings'); pg.wait_for_selector('.nb-contents')
    print('framed: sidebar',pg.locator('aside.sidebar').count(),'| phone bar',pg.locator('.phone-nav, .pn-mark').count(),'| close button',pg.locator('.nb-exit').count(),'| book for:',pg.inner_text('.nb-sub'))
    pg.click('.nb-menu-mark'); pg.wait_for_timeout(350)
    print('corner menu on the contents page:',pg.evaluate("[...document.querySelectorAll('.nb-menu-spot')].map(e=>e.textContent)"))
    pg.click('.nb-menu-spot:has-text("New page")'); pg.wait_for_timeout(600)
    pg.get_by_label('Checklist').check(); pg.get_by_role('button',name='Start the page').click(); pg.wait_for_selector('.nb-page'); pg.wait_for_timeout(900)
    print('For (milestone or task):',pg.evaluate("[...document.querySelectorAll('.arch-link option')].map(o=>o.textContent)"))
    pg.select_option('.arch-link select',T_MS); pg.wait_for_timeout(400)
    print('  saved on the page:',[x for x in state['patches'] if 'task_id' in x][-1:])
    pg.click('.nb-z-names button:has-text("Add name")'); pg.wait_for_timeout(500)
    print('names offered before typing (the Team):',pg.evaluate("[...document.querySelectorAll('.nb-name-match .chip')].map(e=>e.textContent)"))
    pg.locator('.nb-name-match .chip').first.click(); pg.wait_for_timeout(400)
    print('  on the page:',pg.evaluate("[...document.querySelectorAll('.nb-names strong')].map(e=>e.textContent)"))
    pg.click('.nb-check-add'); pg.keyboard.type('Send the owner the revised program'); pg.wait_for_timeout(300)
    print('checklist item offers:',pg.inner_text('.nb-check .arch-task'))
    pg.click('.nb-check .arch-task'); pg.wait_for_timeout(700)
    t=state['tasks'][-1] if state['tasks'] else None
    print('  task made:',{k:t[k] for k in ('project_id','title','kind','status','phase_id','notes')} if t else None)
    print('  item now says:',pg.inner_text('.nb-check .arch-task'))
    pg.screenshot(path='embed.png')
    print('the project open in CAzen itself is unchanged:',pg.evaluate("localStorage.getItem('cazen.currentProject')")==OTHER)
    # the same book in CAzen itself shows none of it
    pg2=ctx.new_page(); pg2.goto(BASE+'#/field-notes/meetings'); pg2.wait_for_timeout(1500)
    print('in CAzen itself: sidebar',pg2.locator('aside.sidebar').count(),'| For',pg2.locator('.arch-link').count(),'| Make task',pg2.locator('.arch-task').count())
    print('page errors:',errs)
    b.close()
