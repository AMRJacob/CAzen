"""The Overview arranged by each person (Jacob, 12/3): right-click (or hold) a card — size, move, hide, add back,
reset; Arrange cards to drag; kept with the person's sign-in, per kind of screen."""
import sys; sys.argv=sys.argv[:1]
exec(open('t_overview.py').read().split('\nwith sync_playwright')[0])
sent=[]
order=lambda pg: [s.get_attribute('data-card') for s in pg.locator('.ov-slot').all()]
widths=lambda pg: {s.get_attribute('data-card'): s.evaluate('e=>Math.round(e.getBoundingClientRect().width)') for s in pg.locator('.ov-slot').all()}
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome')
    ctx=b.new_context(viewport={'width':1440,'height':900}); install(ctx,ex); signed_in(ctx)
    ctx.on('request',lambda r: sent.append(r.post_data) if '/auth/v1/user' in r.url and r.method=='PUT' else None)
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.click('td.p-name'); pg.wait_for_selector('.overview'); pg.wait_for_timeout(900)
    print('desk, as it comes:',order(pg),widths(pg))
    menu=lambda card: (pg.locator(f'.ov-slot[data-card="{card}"]').click(button='right'), pg.wait_for_selector('.ov-menu'))
    menu('contract'); print('menu:',pg.locator('.ov-menu button').all_inner_texts()); print('   url unchanged (link not followed):',pg.url.endswith('/project'))
    pg.click('.ov-menu button:has-text("A third")'); pg.wait_for_timeout(200)
    menu('progress'); pg.click('.ov-menu button:has-text("A third")'); pg.wait_for_timeout(200)
    menu('people'); pg.click('.ov-menu button:has-text("A third")'); pg.wait_for_timeout(200)
    print('three thirds:',widths(pg))
    menu('observations'); pg.click('.ov-menu button:has-text("Hide this card")'); pg.wait_for_timeout(200); print('observations hidden:',order(pg))
    menu('issued'); print('   menu offers back:',[t for t in pg.locator('.ov-menu button').all_inner_texts() if t.startswith('Add')]); pg.click('.ov-menu button:has-text("Add a card: Observations")'); pg.wait_for_timeout(200); print('added back after Last issued:',order(pg))
    menu('people'); pg.click('.ov-menu button:has-text("Move earlier")'); pg.wait_for_timeout(200); print('people earlier:',order(pg))
    # drag: Arrange, then drag People before Contract
    menu('contract'); pg.click('.ov-menu button:has-text("Arrange cards")'); pg.wait_for_selector('.ov-arranging')
    src=pg.locator('.ov-slot[data-card="people"]').bounding_box(); pg.evaluate('scrollTo(0,0)'); pg.wait_for_timeout(200); src=pg.locator('.ov-slot[data-card="people"]').bounding_box(); dst=pg.locator('.ov-slot[data-card="contract"]').bounding_box()
    pg.mouse.move(src['x']+40,src['y']+30); pg.mouse.down()
    for k in range(1,13): pg.mouse.move(src['x']+40+(dst['x']+10-src['x']-40)*k/12, src['y']+30+(dst['y']+30-src['y']-30)*k/12); pg.wait_for_timeout(25)
    pg.screenshot(path='/tmp/ov_drag.png'); pg.mouse.up(); pg.wait_for_timeout(300)
    print('dragged People before Contract:',order(pg),'| still on the Overview:',pg.url.endswith('/project'))
    pg.click('.ov-arranging button:has-text("Done")'); pg.wait_for_timeout(200)
    pg.screenshot(path='/tmp/ov_desk.png',full_page=True)
    pg.reload(); pg.wait_for_selector('.ov-slot'); pg.wait_for_timeout(600); print('after a reload:',order(pg))
    last=json.loads(sent[-1])['data']['prefs']['values']['overview'] if sent else None
    print('sent to the account:',list(last.keys()) if last else None,'| desktop order:',last and last['desktop']['order'])
    # a phone keeps its own: standard order there; hold a card for the menu
    ctx2=b.new_context(**PHONE); install(ctx2,ex); signed_in(ctx2); q=ctx2.new_page()
    q.goto(BASE); q.wait_for_selector('text=Stand-in Office'); q.tap('td.p-name, .p-card'); q.wait_for_selector('.ov-slot'); q.wait_for_timeout(800)
    print('phone, its own layout:',order(q))
    h=q.locator('.ov-slot[data-card="contract"]').bounding_box(); cdp=ctx2.new_cdp_session(q)
    cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':h['x']+50,'y':h['y']+40}]}); q.wait_for_timeout(700); cdp.send('Input.dispatchTouchEvent',{'type':'touchCancel','touchPoints':[]}); q.wait_for_timeout(300)
    print('held on a phone → menu:',q.locator('.ov-menu button').all_inner_texts(),'| no sizes on a phone')
    q.locator('.ov-menu button:has-text("Hide this card")').tap(); q.wait_for_timeout(300); print('   phone after hiding Contract:',order(q))
    q.screenshot(path='/tmp/ov_phone.png')
    # reset on desk
    pg.locator('.ov-slot').first.click(button='right'); pg.click('.ov-menu button:has-text("Reset")'); pg.wait_for_timeout(300); print('desk reset:',order(pg))
    print('errors:',errs); b.close()
