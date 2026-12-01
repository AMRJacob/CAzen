"""Template editor (12/1): attach an item under another — it follows when that one is moved or made taller — and a
field report's template shows where its Observations go."""
from common import *
import os
FR=json.load(open('/tmp/amr_fr.json'))
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); ctx=b.new_context(viewport={'width':1500,'height':1000}); install(ctx,{'doc_templates':lambda r:[{'kind':'field_report','settings':FR}]}); signed_in(ctx)
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.goto(BASE+'#/templates'); pg.wait_for_selector('[role=tab]')
    pg.locator('[role=tab]', has_text=re.compile('Field report', re.I)).first.click(); pg.wait_for_timeout(600)
    print('observations shown in the body:',pg.locator('.el-obs-ghost').count(),'| note:',pg.locator('.props-body .hint:has-text("observations print")').count())
    # Choose WEATHER: and attach it under the LOCATION field.
    pg.locator('.el', has_text='WEATHER:').first.click(); pg.wait_for_timeout(200)
    opts=pg.locator('.props-body label:has-text("Attached under") select option').all_inner_texts(); print('offered:',opts)
    loc=[o for o in opts if 'Location' in o][0]; pg.select_option('.props-body label:has-text("Attached under") select',label=loc); pg.wait_for_timeout(200)
    print('gap shown:',pg.locator('.props-body label:has-text("Gap below it") input').input_value(),'| link drawn:',pg.locator('.attach-link').count())
    wy=lambda: pg.locator('.el', has_text='WEATHER:').first.bounding_box()['y']
    before=wy()
    # Move LOCATION's field 30 pt down by its Y box: WEATHER follows.
    pg.locator('.stage').click(position={'x':5,'y':5}); pg.locator('.el.attached').count()
    lf=[e for e in pg.locator('.el').all() if 'LOCATION' not in (e.inner_text() or '') and e.bounding_box() and abs(e.bounding_box()['y']-pg.locator('.el', has_text='LOCATION:').first.bounding_box()['y'])<3 and e.bounding_box()['x']>pg.locator('.el', has_text='LOCATION:').first.bounding_box()['x']+20]
    lf[0].click(); pg.wait_for_timeout(200)
    y=pg.locator('.props-body .grid4 input').nth(1); v=float(y.input_value()); y.fill(str(v+30)); y.press('Tab'); pg.wait_for_timeout(300)
    print('WEATHER moved with it by (px):',round(wy()-before))
    print('errors:',errs); b.close()
