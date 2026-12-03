"""Punch list PDF (12/1): ribbons line up with the header's left edge and keep the same margin on the right;
a settings window adds rows to the header (client project no., contractor, attendees) under DATE (12/3: LOCATION taken off).
Run with FR_LAYOUT=/tmp/amr_fr.json for the firm's own layout."""
import sys; sys.argv=sys.argv[:1]
exec(open('t_punch.py').read().split('\nwith sync_playwright')[0])
import fitz
V='aaaaaaaa-0000-4000-8000-000000000001'
state['visits']=[{'id':V,'project_id':PROJ,'kind':'punch','visited_on':'2026-12-01','title':'Test Punch List','widgets':{},'created_by':UID,'created_at':'2026-12-01T10:00:00Z','updated_at':'2026-12-01T10:00:00Z'}]
state['obs']=[ob(1,'Clean brick faces',room='Exterior',visit_id=V),ob(2,'Clean up seams on standing seam roof',room='Roof',visit_id=V),ob(3,'Clean window sill',room='Room 224',visit_id=V,photos=['r2:p/ph1.jpg'])]
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); ctx=b.new_context(accept_downloads=True,viewport={'width':1300,'height':950}); install(ctx,extra); signed_in(ctx); ctx.route(re.compile(r'.*/functions/v1/files.*'),files)
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.locator('td.p-name, .p-card').first.click(); pg.wait_for_timeout(500)
    pg.goto(BASE+'#/field-notes/punch'); pg.wait_for_selector('.pb-list'); pg.locator('.pb-list').first.click(); pg.wait_for_selector('.pb-item')
    print('By building in the head:',pg.locator('.pb-page-head label:has-text("By building")').count(),'| gear:',pg.locator('.pb-gear').count())
    pg.locator('.pb-paper').click(button='right',position={'x':20,'y':400}); pg.wait_for_selector('.obs-menu'); print('right-click menu:',pg.locator('.obs-menu button').all_inner_texts())
    pg.click('.obs-menu button:has-text("Settings")'); pg.wait_for_selector('.pb-settings')
    pg.click('.pb-set-add button:has-text("Client project no.")'); pg.locator('.pb-set-row').nth(0).locator('.pb-set-value').fill('CAW 24-117')
    pg.click('.pb-set-add button:has-text("Contractor")'); pg.locator('.pb-set-row').nth(1).locator('.pb-set-value').fill('Carson & Associates')
    pg.click('.pb-set-add button:has-text("Attendees")'); pg.locator('.pb-set-row').nth(2).locator('.pb-set-value').fill('Jacob — AMR Architects\nSuperintendent — Carson & Associates\nOwner rep — Central Arkansas Water')
    pg.click('.pb-set-add button:has-text("Other")'); pg.locator('.pb-set-row').nth(3).locator('.pb-set-label').fill('Permit')
    pg.locator('.pb-settings').screenshot(path='punchsettings.png')
    pg.click('.pb-set-end button'); pg.wait_for_timeout(500)
    print('saved:',state['visits'][0]['widgets'].get('_punch',{}).get('fields'))
    pg.click('button:has-text("Export PDF")'); pg.wait_for_selector('.pe-pages img',timeout=20000); pg.wait_for_timeout(1500)
    with pg.expect_download() as d: pg.click('.pe button:has-text("Download")')
    path=d.value.path(); doc=fitz.open(path); pgp=doc[0]
    doc[0].get_pixmap(dpi=110).save('punchhead.png')
    words=pgp.get_text('words')
    def x0(t): return [round(w[0]) for w in words if w[4]==t]
    print('left edges — DATE:',x0('DATE:'),'CLIENT:',x0('CLIENT'),'| header text right edge max:',round(max(w[2] for w in words if w[1]<120)))
    rects=[d_ for d_ in pgp.get_drawings() if d_['rect'].width>300]
    print('ribbon/rule x span:',sorted({(round(r['rect'].x0),round(r['rect'].x1)) for r in rects}))
    print('text:',[l for l in pgp.get_text().split('\n') if l.strip()][:22])
    print('errors:',errs); b.close()
