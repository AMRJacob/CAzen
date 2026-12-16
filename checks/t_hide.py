"""Hide a project until it is needed — each person's own (hidden_projects, 0066): right-click it on Projects,
Hide; a button under the list shows the hidden ones; bring one back. projects.hidden_in is not read or written."""
from common import *
P2='44444444-4444-4444-8444-444444444444'; P3='55555555-5555-4555-8555-555555555555'
# P3 carries the old project-wide mark: it must be listed, because no one hid it for this person.
rows=[dict(FIX['projects'][0]), dict(FIX['projects'][0],id=P2,number='2502',name='Design-phase School'),
      dict(FIX['projects'][0],id=P3,number='2503',name='Old Mark',hidden_in=['cazen'])]
mine=[{'project_id':P2,'app':'archmgmt'}] # hidden in archMGMT only: still listed here
calls=[]
def get(req): calls.append(('GET',req.url)); return [{'project_id':r['project_id']} for r in mine if r['app']=='cazen' and 'app=eq.cazen' in req.url]
def post(req):
    body=json.loads(req.post_data); calls.append(('POST',body)); mine.append({'project_id':body['project_id'],'app':body['app']}); return []
def delete(req):
    i=re.search(r'project_id=eq\.([0-9a-f-]+)',req.url).group(1); calls.append(('DELETE',req.url)); mine[:]=[r for r in mine if not (r['project_id']==i and r['app']=='cazen')]; return []
def patch(req): calls.append(('PATCH projects',req.post_data)); return []
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); ctx=b.new_context(viewport={'width':1440,'height':900})
    install(ctx,{'projects':lambda r: rows,'PATCH:projects':patch,'plans':[],'hidden_projects':get,'POST:hidden_projects':post,'DELETE:hidden_projects':delete}); signed_in(ctx)
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.wait_for_timeout(400)
    print('listed at first:',pg.locator('table.projects tbody tr').count(),'(3 expected) | show-hidden button:',pg.locator('.p-hidden-toggle').count())
    print('asked only for this person, in CAzen:',[c for c in calls if c[0]=='GET'][-1][1].split('?')[1])
    pg.locator('td.p-name',has_text='Design-phase School').click(button='right'); pg.wait_for_selector('.take-card')
    print('card:',pg.locator('.take-hide').inner_text().replace('\n',' | '))
    pg.locator('.take-hide').click(); pg.wait_for_timeout(500)
    print('saved:',[c for c in calls if c[0]=='POST'][-1][1])
    print('listed after hiding:',pg.locator('table.projects tbody tr').count(),'| button says:',pg.locator('.p-hidden-toggle').inner_text())
    pg.locator('.p-hidden-toggle button').click(); pg.wait_for_timeout(200)
    print('shown again under the list:',pg.locator('table.projects tbody tr').count(),'| tagged hidden:',pg.locator('tr.p-hidden .tag',has_text='hidden').count())
    pg.locator('tr.p-hidden td.p-name').click(button='right'); pg.wait_for_selector('.take-card')
    print('on a hidden one:',pg.locator('.take-hide').inner_text().replace('\n',' | '))
    pg.locator('.take-hide').click(); pg.wait_for_timeout(500)
    print('removed:',[c for c in calls if c[0]=='DELETE'][-1][1].split('?')[1],'| hidden rows left:',pg.locator('tr.p-hidden').count(),'| button gone:',pg.locator('.p-hidden-toggle').count()==0)
    print('projects written:',[c for c in calls if c[0].startswith('PATCH')])
    pg.reload(); pg.wait_for_selector('text=Stand-in Office')
    print('page errors:',errs)
    b.close()
