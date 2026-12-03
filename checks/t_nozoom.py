"""Touch screens (12/3): no box under 16px on the punch list or in the photo window, so iPhone Safari never zooms the page in and pushes the circle to the edge."""
import sys; sys.argv=['x']
exec(open('t_punchphotos.py').read().split('with sync_playwright() as p:')[0])
small="""(()=>[...document.querySelectorAll('input:not([type=file]):not([type=checkbox]):not([type=radio]),textarea,select')].filter(e=>e.offsetParent).map(e=>[e.className||e.getAttribute('aria-label')||e.tagName, getComputedStyle(e).fontSize]).filter(x=>parseFloat(x[1])<16))()"""
wide="(()=>[document.documentElement.scrollWidth, innerWidth])()"
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); ctx=b.new_context(accept_downloads=True,**PHONE)
    install(ctx,extra); signed_in(ctx)
    ctx.route(re.compile(r'.*/functions/v1/files.*'),files); ctx.route(re.compile(r'.*/blob/.*'),blob)
    pg=ctx.new_page()
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.locator('td.p-name, .p-card').first.tap(); pg.wait_for_timeout(500)
    pg.goto(BASE+'#/field-notes/punch'); pg.wait_for_selector('.pb-new'); pg.wait_for_timeout(300)
    print('new-list page small boxes:', pg.evaluate(small))
    pg.fill('.pb-new-row input[aria-label=Name]','Walk'); pg.locator('.pb-new-row button.primary').tap(); pg.wait_for_selector('.pb-add'); pg.wait_for_timeout(300)
    print('list page small boxes:', pg.evaluate(small), 'width', pg.evaluate(wide))
    pg.fill('.pb-room','Lobby'); pg.locator('.pb-title').fill('Gap')
    pg.locator('.pb-add input[type=file][capture]').set_input_files('/tmp/ph2.jpg'); pg.wait_for_selector('.photo-viewer'); pg.wait_for_timeout(400)
    print('viewer small boxes:', pg.evaluate(small), 'focused:', pg.evaluate("[document.activeElement.className, getComputedStyle(document.activeElement).fontSize]"), 'width', pg.evaluate(wide))
    pg.keyboard.press('Enter'); pg.wait_for_timeout(400)
    print('after: width', pg.evaluate(wide), 'circle box', pg.locator('.nb-menu-mark, .pn-mark').first.bounding_box())
    pg.screenshot(path='nozoom_punch.png'); b.close()
