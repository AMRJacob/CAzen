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
    menu('contract'); print('menu:',pg.locator('.ov-menu button').all_inner_texts(),'| link not followed:',pg.url.endswith('/project'))
    pg.click('.ov-menu button:has-text("Arrange cards")'); pg.wait_for_selector('.ov-arranging')
    print('bar:',pg.locator('.ov-arranging button').all_inner_texts(),'| tools on a card:',pg.locator('.ov-slot[data-card="contract"] .ov-tools button').all_inner_texts())
    tool=lambda card,t: (pg.locator(f'.ov-slot[data-card="{card}"] .ov-tools button[title="{t}"]').click(), pg.wait_for_timeout(150))
    for c in ('contract','progress','people'): tool(c,'A third')
    print('three thirds:',widths(pg),'| still arranging:',pg.locator('.ov-arranging').count()==1)
    pg.locator('.ov-slot[data-card="observations"] .ov-remove').click(); pg.wait_for_timeout(150); print('× Observations:',order(pg))
    pg.click('.ov-arranging button:has-text("Add a card")'); print('   add list:',pg.locator('.ov-add button').all_inner_texts()); pg.click('.ov-add button:has-text("Observations")'); pg.wait_for_timeout(150); print('   added back (at the end):',order(pg))
    pg.evaluate('scrollTo(0,0)'); pg.wait_for_timeout(200)
    src=pg.locator('.ov-slot[data-card="people"]').bounding_box(); dst=pg.locator('.ov-slot[data-card="contract"]').bounding_box()
    pg.mouse.move(src['x']+40,src['y']+60); pg.mouse.down()
    for k in range(1,13): pg.mouse.move(src['x']+40+(dst['x']+10-src['x']-40)*k/12, src['y']+60+(dst['y']+60-src['y']-60)*k/12); pg.wait_for_timeout(25)
    pg.mouse.up(); pg.wait_for_timeout(300)
    print('dragged People before Contract:',order(pg),'| still on the Overview:',pg.url.endswith('/project'))
    pg.screenshot(path='/tmp/ov_arr.png')
    pg.click('.ov-arranging button:has-text("Done")'); pg.wait_for_timeout(200)
    pg.reload(); pg.wait_for_selector('.ov-slot'); pg.wait_for_timeout(600); print('after a reload:',order(pg),widths(pg))
    last=json.loads(sent[-1])['data']['prefs']['values']['overview'] if sent else None
    print('sent to the account:',list(last.keys()) if last else None)
    # a phone keeps its own: standard order there; hold a card for the menu
    ctx2=b.new_context(**PHONE); install(ctx2,ex); signed_in(ctx2); q=ctx2.new_page()
    q.goto(BASE); q.wait_for_selector('text=Stand-in Office'); q.tap('td.p-name, .p-card'); q.wait_for_selector('.ov-slot'); q.wait_for_timeout(800)
    print('phone, its own layout:',order(q))
    h=q.locator('.ov-slot[data-card="contract"]').bounding_box(); cdp=ctx2.new_cdp_session(q)
    cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':h['x']+50,'y':h['y']+40}]}); q.wait_for_timeout(700); cdp.send('Input.dispatchTouchEvent',{'type':'touchCancel','touchPoints':[]}); q.wait_for_timeout(300)
    print('held on a phone → menu:',q.locator('.ov-menu button').all_inner_texts())
    q.locator('.ov-menu button:has-text("Arrange cards")').tap(); q.wait_for_selector('.ov-arranging'); print('   phone tools:',q.locator('.ov-slot[data-card="contract"] .ov-tools button').all_inner_texts())
    q.locator('.ov-slot[data-card="contract"] .ov-remove').tap(); q.wait_for_timeout(300); print('   phone after × Contract:',order(q))
    q.screenshot(path='/tmp/ov_phone.png')
    # reset on desk
    pg.locator('.ov-slot').first.click(button='right'); pg.click('.ov-menu button:has-text("Arrange")'); pg.click('.ov-arranging button:has-text("Reset")'); pg.wait_for_timeout(300); print('desk reset:',order(pg))
    print('errors:',errs); b.close()
