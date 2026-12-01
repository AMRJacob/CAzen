"""Punch list order (12/1): numbers run from the top of the page down; drag an item within its location, or a
whole location with its items; paste items in from another document; the list's menu (right-click, or ⋯);
right-click a list on the contents page for the same. "phone" for a phone (touch drag)."""
import sys; ON_PHONE=len(sys.argv)>1 and sys.argv[1]=='phone'; sys.argv=sys.argv[:1]
exec(open('t_punch.py').read().split('\nwith sync_playwright')[0])
V='aaaaaaaa-0000-4000-8000-000000000001'
state['visits']=[{'id':V,'project_id':PROJ,'kind':'punch','visited_on':'2026-12-01','title':'Test Punch List','widgets':{'_punch':{'buildings':False,'numbers':{},'last':0}},'created_by':UID,'created_at':'2026-12-01T10:00:00Z','updated_at':'2026-12-01T10:00:00Z'}]
def mk(n,t,room,at): o=ob(n,t,room=room,visit_id=V); o['created_at']=f'2026-12-01T1{at}:00:00Z'; return o
# As in Jacob's screenshot: Room 224 made first, then Exterior, then Roof.
state['obs']=[mk(1,'Clean window sill','Room 224',1),mk(2,'Clean brick faces','Exterior',2),mk(3,'Clean up seams on standing seam roof','Roof',3),mk(4,'Repair fascia and gutter','Roof',4)]
def seq(): return state['visits'][0]['widgets']['_punch'].get('seq')
def shown(pg): return [(g.locator('.pb-group-h').inner_text().split('\n')[0].strip() if g.locator('.pb-group-h').count() else '', [l.inner_text().replace('\n',' ') for l in g.locator('.pb-item-line').all()]) for g in pg.locator('.pb-group').all()]
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome')
    ctx=b.new_context(**({'viewport':{'width':390,'height':844},'device_scale_factor':3,'is_mobile':True,'has_touch':True} if ON_PHONE else {'viewport':{'width':1300,'height':950}}))
    install(ctx,extra); signed_in(ctx)
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.locator('td.p-name, .p-card').first.click(); pg.wait_for_timeout(500)
    pg.goto(BASE+'#/field-notes/punch'); pg.wait_for_selector('.pb-list'); pg.locator('.pb-list').first.click(); pg.wait_for_selector('.pb-item'); pg.wait_for_timeout(600)
    print('top to bottom:',shown(pg)); print('order kept on the list:',[i[-1] for i in (seq() or [])])
    def drag(grip,target,below):
        grip.evaluate("e=>e.scrollIntoView({block:'center'})"); pg.wait_for_timeout(250)
        g=grip.bounding_box(); t=target.bounding_box()
        x,y=g['x']+g['width']/2,g['y']+g['height']/2; ty=t['y']+t['height']*(0.9 if below else 0.1)
        if ON_PHONE:
            cdp=ctx.new_cdp_session(pg)
            cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]})
            for k in range(1,11): cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x,'y':y+(ty-y)*k/10}]}); pg.wait_for_timeout(30)
            cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
        else:
            pg.mouse.move(x,y); pg.mouse.down()
            for k in range(1,11): pg.mouse.move(x,y+(ty-y)*k/10); pg.wait_for_timeout(30)
            pg.mouse.up()
        pg.wait_for_timeout(600)
    drag(pg.locator('.pb-group:has-text("ROOM 224") .pb-grip-h'),pg.locator('.pb-group-h').last,True)
    print('Room 224 dragged to the bottom:',shown(pg))
    drag(pg.locator('.pb-item:has-text("Repair fascia") .pb-grip'),pg.locator('.pb-item:has-text("Clean up seams")'),False)
    print('fascia above seams:',shown(pg),'| no item opened:',pg.locator('.obs-form').count()==0)
    pg.select_option('.pb-bar select','trade'); pg.wait_for_timeout(300); print('by trade: numbers stay with items, no grips:',[l.inner_text().replace('\n',' ') for l in pg.locator('.pb-item-line').all()],pg.locator('.pb-grip').count())
    pg.select_option('.pb-bar select','room'); pg.wait_for_timeout(300)
    # Import from a pasted document.
    pg.click('.pb-gear'); print('menu:',pg.locator('.obs-menu button').all_inner_texts()); pg.click('.obs-menu button:has-text("Import")'); pg.wait_for_selector('.pb-import')
    pg.fill('.pb-import-text','EXTERIOR:\n• Caulk at storefront head\nLOBBY\n1. Adjust door closer\n2. Replace cracked floor tile\n')
    pg.locator('.pb-import').screenshot(path='pbimport.png'); print('preview:',pg.locator('.pb-import-list li').all_inner_texts()); (pg.locator('.pb-import button.primary').tap() if ON_PHONE else pg.click('.pb-import button.primary')); pg.wait_for_timeout(1500)
    print('after import:',shown(pg)); print('saved items:',len(state['obs']))
    pg.screenshot(path=f'punchdrag{"_phone" if ON_PHONE else ""}.png', full_page=True)
    # Contents: right-click a list.
    pg.goto(BASE+'#/field-notes/punch'); pg.wait_for_selector('.pb-list')
    if not ON_PHONE:
        pg.locator('.pb-lists li').first.click(button='right'); print('contents menu:',pg.locator('.obs-menu button').all_inner_texts())
        pg.click('.obs-menu button:has-text("Import")'); pg.wait_for_selector('.pb-import'); print('opened the list with import:',pg.locator('.pb-page').count()==1)
    print('errors:',errs); b.close()
