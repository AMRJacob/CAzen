"""Phone menu after the third book became Punch List (Jacob, 12/1): Punch List in the first row, Observations under
More; and Settings' Refresh app button beside the version, which reloads the app."""
from common import *
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); ctx=b.new_context(**PHONE); install(ctx,{'site_visits':[],'observations':[],'observation_types':[],'observation_tags':[]}); signed_in(ctx)
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.locator('td.p-name, .p-card').first.click(); pg.wait_for_timeout(500)
    pg.locator('.pn-mark').first.tap(); pg.wait_for_timeout(300)
    print('first row:', pg.locator('.pn-bar .pn-spot').all_inner_texts())
    pg.locator('.pn-bar button.pn-spot').first.tap(); pg.wait_for_timeout(300)
    print('more:', pg.locator('.pn-bar .pn-spot').all_inner_texts())
    pg.goto(BASE+'#/settings'); pg.wait_for_selector('.build-refresh')
    print('settings foot:', pg.locator('.build-line').inner_text().replace('\n',' | '))
    pg.evaluate("window.__before = 1"); pg.locator(".build-refresh").tap(); pg.wait_for_timeout(300); busy=pg.locator(".build-line").inner_text(); pg.wait_for_timeout(5500); print("while refreshing:", busy.replace("\n"," | "))
    print('reloaded:', pg.evaluate("window.__before === undefined"), '| errors:', errs); b.close()
