"""Punch list (12/1): drag an item's grip to renumber within its heading; Renumber 1..n in the order shown;
an open punch list drawn as a sheet of paper. "phone" for a phone (touch drag)."""
import sys; ON_PHONE=len(sys.argv)>1 and sys.argv[1]=='phone'; sys.argv=sys.argv[:1]
exec(open('t_punch.py').read().split('\nwith sync_playwright')[0])
V='aaaaaaaa-0000-4000-8000-000000000001'
LIST={'id':V,'project_id':PROJ,'kind':'punch','visited_on':'2026-12-01','title':'Final walk','widgets':{},'created_by':UID,'created_at':'2026-12-01T10:00:00Z','updated_at':'2026-12-01T10:00:00Z'}
rooms=['Room 104','Lobby','Room 104','Lobby','Room 104']
state['visits']=[LIST]; state['obs']=[ob(n+1,f'Item {"ABCDE"[n]}',room=rooms[n],visit_id=V,ref=40+n) for n in range(5)]
def nums(): return state['visits'][0].get('widgets',{}).get('_punch',{}).get('numbers',{})
def shown(pg): return pg.evaluate("[...document.querySelectorAll('.pb-item-line')].map(l=>l.innerText.replace(/\\s+/g,' '))")
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome')
    ctx=b.new_context(**({'viewport':{'width':390,'height':844},'device_scale_factor':3,'is_mobile':True,'has_touch':True} if ON_PHONE else {'viewport':{'width':1300,'height':950}}))
    install(ctx,extra); signed_in(ctx)
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.locator('td.p-name, .p-card').first.click(); pg.wait_for_timeout(500)
    pg.goto(BASE+'#/field-notes/punch?list='+V); pg.wait_for_timeout(600)
    if not pg.locator('.pb-page').count(): pg.locator('.pb-list').first.click()
    pg.wait_for_selector('.pb-item'); pg.select_option('.pb-bar select','number'); pg.wait_for_timeout(800)
    print('paper:',pg.evaluate("(()=>{const s=getComputedStyle(document.querySelector('.pb-page'));return [s.borderTopStyle, s.boxShadow!=='none', s.backgroundImage.includes('gradient')]})()"))
    print('numbered:',shown(pg))
    def drag(i_from,i_to):
        g=pg.locator('.pb-grip').nth(i_from).bounding_box(); t=pg.locator('.pb-item').nth(i_to).bounding_box()
        x,y=g['x']+g['width']/2,g['y']+g['height']/2; ty=t['y']+t['height']*0.8 if i_to>i_from else t['y']+t['height']*0.2
        if ON_PHONE:
            cdp=ctx.new_cdp_session(pg)
            cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]})
            for k in range(1,9): cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x,'y':y+(ty-y)*k/8}]}); pg.wait_for_timeout(30)
            cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
        else:
            pg.mouse.move(x,y); pg.mouse.down()
            for k in range(1,9): pg.mouse.move(x,y+(ty-y)*k/8); pg.wait_for_timeout(30)
            pg.mouse.up()
        pg.wait_for_timeout(500)
    drag(0,3)
    print('dragged 1 below 4:',shown(pg),'| saved:',sorted((v,k[-1]) for k,v in nums().items()),'| no edit window opened:',pg.locator('.obs-form').count()==0)
    pg.select_option('.pb-bar select','room'); pg.wait_for_timeout(400); print('by room:',shown(pg))
    drag(1,0)
    print('dragged within Lobby (others unchanged):',shown(pg))
    pg.click('.pb-bar-end button:has-text("Renumber")'); pg.wait_for_selector('.take-card'); print('asks:',pg.inner_text('.take-card p')[:90])
    pg.click('.take-card button.primary'); pg.wait_for_timeout(500); print('renumbered as shown:',shown(pg),'last',state['visits'][0]['widgets']['_punch']['last'])
    pg.check('.pb-openonly input'); pg.wait_for_timeout(200); print('renumber off while filtered:',pg.locator('.pb-bar-end button:has-text("Renumber")').is_disabled())
    pg.uncheck('.pb-openonly input'); pg.screenshot(path=f'punchdrag{"_phone" if ON_PHONE else ""}.png'); print('errors:',errs); b.close()
