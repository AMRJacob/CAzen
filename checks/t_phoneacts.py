"""Circle menu on a punch item's page (12/1): Save and Cancel are on it; it stays in the visible part of the
screen when a keyboard shrinks it. "phone" for a phone."""
import sys; WANT_PHONE=len(sys.argv)>1; sys.argv=sys.argv[:1]
exec(open('t_punchdrag.py').read().split('\nwith sync_playwright')[0])
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome')
    ctx=b.new_context(**({'viewport':{'width':390,'height':844},'device_scale_factor':2,'is_mobile':True,'has_touch':True} if WANT_PHONE else {'viewport':{'width':1300,'height':900}}))
    install(ctx,extra); signed_in(ctx)
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    hit=(lambda s: pg.locator(s).first.tap()) if WANT_PHONE else (lambda s: pg.locator(s).first.click())
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.locator('td.p-name, .p-card').first.click(); pg.wait_for_timeout(500)
    pg.goto(BASE+'#/field-notes/punch'); pg.wait_for_selector('.pb-list'); hit('.pb-list'); pg.wait_for_selector('.pb-item'); pg.wait_for_timeout(300)
    hit('.pb-item-main'); pg.wait_for_selector('.obs-form'); pg.wait_for_timeout(300)
    hit('.nb-menu-mark'); pg.wait_for_timeout(400); print('circle on an item:',pg.locator('.nb-menu-bar .nb-menu-spot span').all_inner_texts())
    hit('.nb-menu-mark') if False else None
    pg.fill('.obs-title-box','Clean window sill and frame'); pg.wait_for_timeout(100)
    if not pg.locator('.nb-menu.open').count(): hit('.nb-menu-mark'); pg.wait_for_timeout(400)
    hit('.nb-menu-bar button:has-text("Save")'); pg.wait_for_timeout(900)
    print('saved from the circle — back on the list:',pg.locator('.pb-page').count()==1,'| saved title:',[o['title'] for o in state['obs'] if 'sill' in o['title']])
    hit('.pb-item-main'); pg.wait_for_selector('.obs-form'); hit('.nb-menu-mark'); pg.wait_for_timeout(400); hit('.nb-menu-bar button:has-text("Cancel")'); pg.wait_for_timeout(500)
    print('cancel from the circle:',pg.locator('.pb-page').count()==1)
    hit('.pb-item-main'); pg.wait_for_selector('.obs-form'); pg.wait_for_timeout(300)
    lifted=pg.evaluate("""(async()=>{const vv=window.visualViewport;const h=innerHeight-300;Object.defineProperty(vv,'height',{get:()=>h,configurable:true});vv.dispatchEvent(new Event('resize'));await new Promise(r=>setTimeout(r,400));const r=document.querySelector('.nb-menu').getBoundingClientRect();return [Math.round(r.bottom), h]})()""")
    print('with a keyboard — circle bottom, visible bottom:',lifted)
    pg.screenshot(path=f'phoneacts{"_phone" if WANT_PHONE else ""}.png'); print('errors:',errs); b.close()
