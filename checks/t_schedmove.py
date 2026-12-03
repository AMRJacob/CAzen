"""The schedule chart: click the edge between two lines to add one there; drag lines between headings."""
from common import *
import sys
def A(n,name,level,sort,h=False,s=None,e=None):
    return {'id':'a%07d-0000-4000-8000-000000000000'%n,'project_id':PROJ,'contract_id':None,'name':name,'is_heading':h,'starts_on':s,'ends_on':e,'percent':0,'sort':sort,'level':level,'ref':None,'color':None}
def outline():
    return [A(1,'Job',0,10,True),A(2,'Sitework',1,20,True),A(3,'Mobilization',2,30,False,'2026-01-05','2026-01-09'),A(4,'Grading',2,40,False,'2026-01-12','2026-01-30'),
            A(5,'Structure',1,50,True),A(6,'Footings',2,60,False,'2026-02-02','2026-02-20'),A(7,'Steel',2,70,False,'2026-03-02','2026-03-27'),
            A(8,'Closeout',1,80,True),A(9,'Punch list',2,90,False,'2026-06-01','2026-06-12')]
def flat():
    return [A(1,'SITEWORK',0,1,True),A(2,'Mobilization',0,2,False,'2026-01-05','2026-01-09'),A(3,'Grading',0,3,False,'2026-01-12','2026-01-30'),
            A(4,'STRUCTURE',0,4,True),A(5,'Footings',0,5,False,'2026-02-02','2026-02-20')]
state={'acts':[]}
def post(req):
    row=json.loads(req.post_data); row=row[0] if isinstance(row,list) else row
    made=dict({'percent':0,'level':0,'ref':None,'color':None,'contract_id':None},**row,id='b%07d-0000-4000-8000-000000000000'%len(state['acts'])); state['acts'].append(made); return made
def patch(req):
    m=re.search(r'id=eq\.([0-9a-f-]+)',req.url)
    for a in state['acts']:
        if m and a['id']==m.group(1): a.update(json.loads(req.post_data))
    return []
def delete(req):
    m=re.search(r'id=eq\.([0-9a-f-]+)',req.url); state['acts']=[a for a in state['acts'] if not (m and a['id']==m.group(1))]; return []
extra={'schedule_activities':lambda r: sorted(state['acts'],key=lambda a:a['sort']),'POST:schedule_activities':post,'PATCH:schedule_activities':patch,'DELETE:schedule_activities':delete,
       'schedule_activity_lines':[],'schedule_versions':[],'pay_contracts':[]}
stored=lambda: [(a['name'],a['level']) for a in sorted(state['acts'],key=lambda a:a['sort'])]
fails=[]
def eq(a,b,n):
    ok=a==b; print('ok  ' if ok else 'FAIL',n,'' if ok else '%r != %r'%(a,b)); ok or fails.append(n)
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); ctx=b.new_context(viewport={'width':1440,'height':1000}); install(ctx,extra); signed_in(ctx)
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m: m.type=='error' and errs.append(m.text[:200]))
    def start(acts):
        state['acts']=acts
        if not pg.url.startswith(BASE): pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.click('td.p-name'); pg.wait_for_timeout(300); pg.goto(BASE+'#/documents')
        pg.goto(BASE+'#/schedule'); pg.reload(); pg.wait_for_selector('.gx [data-k]')
    row=lambda name: pg.locator('.gx [data-k]',has_text=name).first.bounding_box()
    shown=lambda: pg.evaluate("[...document.querySelectorAll('.gx [data-k] .gx-name')].map(e=>e.title)")
    def drag(name,to_y,dx=0,x=None):
        r=row(name); x0=x if x is not None else r['x']+140; y0=r['y']+r['height']/2
        pg.mouse.move(x0,y0); pg.mouse.down(); pg.mouse.move(x0,y0+8 if to_y>y0 else y0-8,steps=2); pg.mouse.move(x0+dx,to_y,steps=6); pg.wait_for_timeout(120)
        label=pg.locator('.gx-slot span').inner_text() if pg.locator('.gx-slot').count() else None
        pg.mouse.up(); pg.wait_for_timeout(400); return label

    # ----- an outline -----
    start(outline())
    r=row('Grading'); pg.mouse.move(r['x']+140,r['y']+r['height']/2); pg.wait_for_timeout(100)
    eq(pg.locator('.gx-slot').count(),0,'middle of a row: no edge lit')
    pg.mouse.move(r['x']+140,r['y']+r['height']+1); pg.wait_for_timeout(100)
    eq(pg.locator('.gx-slot-add span').inner_text(),'+ Add under Sitework','the edge under the pointer says where a line would go')
    pg.screenshot(path='schedmove_hover.png')
    pg.mouse.down(); pg.mouse.up(); pg.wait_for_selector('.gx-editing input[aria-label="Activity name"]')
    eq(pg.evaluate("(()=>{const i=document.activeElement;return [i.value,i.selectionStart,i.selectionEnd]})()"),['New activity',0,12],'a click opens a new line with its name selected')
    pg.keyboard.type('Dry-in'); pg.fill('.gx-editing input[aria-label="Start"]','2026-04-15'); pg.wait_for_timeout(200)
    eq(pg.locator('.gx-editing input[aria-label="Finish"]').count(),0,'a milestone has one date')
    pg.screenshot(path='schedmove_edit.png')
    pg.click('.gx-editing button:has-text("Done")'); pg.wait_for_timeout(400)
    eq(stored()[2:6],[('Mobilization',2),('Grading',2),('Dry-in',2),('Structure',1)],'kept between Grading and Structure, in Sitework')
    made=[a for a in state['acts'] if a['name']=='Dry-in'][0]
    eq((made['starts_on'],made['ends_on'],made['sort']),('2026-04-15','2026-04-15',45),'one date, a sort between its neighbours')
    eq(pg.locator('.gx-mile').count(),1,'drawn as a diamond')

    # Escape takes a line just added away again.
    r=row('Footings'); pg.mouse.move(r['x']+140,r['y']-1); pg.wait_for_timeout(80); pg.mouse.down(); pg.mouse.up(); pg.wait_for_selector('.gx-editing'); pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    eq(len(state['acts']),10,'Escape on a line just added removes it')

    # An activity to another category.
    r=row('Steel'); label=drag('Dry-in',r['y']+r['height']-2)
    eq(label,'Move under Structure','dragging says which heading it will land under')
    eq(stored()[4:8],[('Structure',1),('Footings',2),('Steel',2),('Dry-in',2)],'the milestone is in Structure')
    # Sideways while dragging: out one level, beside Structure rather than in it.
    r=row('Dry-in'); label=drag('Punch list',row('Dry-in')['y']+row('Dry-in')['height']-2,dx=-20)
    eq((label,stored()[7:10]),('Move under Job',[('Dry-in',2),('Punch list',1),('Closeout',1)]),'sideways sets how deep')
    # A heading takes what is under it.
    r=row('Sitework'); label=drag('Structure',r['y']+2)
    eq(stored()[:8],[('Job',0),('Structure',1),('Footings',2),('Steel',2),('Dry-in',2),('Sitework',1),('Mobilization',2),('Grading',2)],'a heading goes with its lines')
    eq(shown()[:3],['Job','Structure','Footings'],'and the chart shows it')
    # Dragged from the chart side: up and down moves the row, sideways still pans.
    box=pg.locator('.gx-head .gx-chart').bounding_box()
    r=row('Mobilization'); drag('Grading',r['y']+2,x=box['x']+300)
    eq(stored()[5:8],[('Sitework',1),('Grading',2),('Mobilization',2)],'a row dragged by its bar')
    pg.click('button[aria-label="Zoom in"]'); r=row('Grading'); y=r['y']+13; pg.mouse.move(box['x']+300,y); pg.mouse.down(); pg.mouse.move(box['x']+200,y+2,steps=4); pg.mouse.up(); pg.wait_for_timeout(200)
    eq((float(pg.evaluate("getComputedStyle(document.querySelector('.gx')).getPropertyValue('--gp')"))>0,stored()[6]),(True,('Grading',2)),'sideways on the chart still moves through time and moves no row')
    pg.screenshot(path='schedmove_after.png')
    pg.reload(); pg.wait_for_selector('.gx [data-k]'); eq(shown()[:6],['Job','Structure','Footings','Steel','Dry-in','Sitework'],'the order is there after a reload')

    # ----- a flat schedule with sorts that leave no room -----
    start(flat())
    r=row('Grading'); pg.mouse.move(r['x']+140,r['y']+r['height']); pg.wait_for_timeout(80)
    eq(pg.locator('.gx-slot-add span').inner_text(),'+ Add under SITEWORK','flat: the heading above')
    pg.mouse.down(); pg.mouse.up(); pg.wait_for_selector('.gx-editing'); pg.keyboard.type('Pad ready'); pg.keyboard.press('Enter'); pg.wait_for_timeout(500)
    eq([(a['name'],a['sort']) for a in sorted(state['acts'],key=lambda a:a['sort'])],[('SITEWORK',10),('Mobilization',20),('Grading',30),('Pad ready',40),('STRUCTURE',50),('Footings',60)],'no room between whole numbers: numbered again in tens')
    r=row('Footings'); drag('Pad ready',r['y']+r['height']+3)
    eq([n for n,_ in stored()],['SITEWORK','Mobilization','Grading','STRUCTURE','Footings','Pad ready'],'flat: dragged under another heading')
    # A folded heading: a line added after it opens it, since that is where the line is.
    pg.click('button[aria-label="Hide what is under STRUCTURE"]'); pg.wait_for_timeout(150)
    r=row('STRUCTURE'); pg.mouse.move(r['x']+140,r['y']+r['height']-1); pg.wait_for_timeout(80); pg.mouse.down(); pg.mouse.up(); pg.wait_for_selector('.gx-editing')
    pg.keyboard.type('Topping out'); pg.keyboard.press('Enter'); pg.wait_for_timeout(400)
    eq(shown()[-3:],['Footings','Pad ready','Topping out'],'added after a folded heading: it opens to show it')
    print('errors:',[e for e in errs if 'favicon' not in e][:5]); errs and fails.append('errors')
    b.close()
print('FAILED: %s'%fails if fails else 'all passed'); sys.exit(1 if fails else 0)
