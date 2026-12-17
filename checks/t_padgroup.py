"""Sketch pad (12/17): Shift-click picks up several; a corner of their frame scales them together; one undo.\n
import sys
from common import *
from t_touch import pad, visit
import t_fix, json, re, copy
posts=[]; patches=[]; padpatch=[]; dels=[]
def post(r):
    row=json.loads(r.post_data); row=row[0] if isinstance(row,list) else row; posts.append(row); return [row] if 'pgrst.object' not in (r.headers.get('accept') or '') else row
ex=copy.deepcopy(t_fix.extra); v=dict(visit)
ex.update({'site_visits':[v],'note_pads':lambda r: pad if 'pgrst.object' in (r.headers.get('accept') or '') else [pad],'pad_marks':[],'POST:pad_marks':post,'observations':[],'observation_types':[]})
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); ctx=b.new_context(**(PHONE if __import__('os').environ.get('PHONE') else {'viewport':{'width':1300,'height':900}})); install(ctx,ex); signed_in(ctx)
    def w(route):
        if route.request.method=='PATCH': patches.append(json.loads(route.request.post_data)); return route.fulfill(status=204,body='')
        if route.request.method=='DELETE': dels.append(route.request.url[-60:]); return route.fulfill(status=204,body='')
        route.fallback()
    def wp(route):
        if route.request.method=='PATCH': padpatch.append(json.loads(route.request.post_data)); return route.fulfill(status=204,body='')
        route.fallback()
    ctx.route(re.compile(r'.*/rest/v1/pad_marks\?.*'),w); ctx.route(re.compile(r'.*/rest/v1/note_pads\?.*'),wp)
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.click('td.p-name'); pg.wait_for_timeout(300); pg.goto(BASE+'#/field-notes/reports'); pg.click('.nb-toc button'); pg.wait_for_selector('.nb-page'); pg.wait_for_timeout(400)
    pg.click('.nb-menu .nb-menu-mark'); pg.wait_for_timeout(450); pg.click('.nb-menu .nb-menu-spot:has-text("Sketch")'); pg.wait_for_selector('.padview'); pg.wait_for_timeout(700)
    phone=pg.locator('.padmenu').count()>0
    print('menu on this screen:', 'circle bar' if phone else 'palette', '| palette tools:' if not phone else '', [x.get_attribute('aria-label') for x in pg.locator('.mk-grid button').all()] if not phone else '')
    def menu(name=None):
        if phone and pg.locator('.padmenu.open').count()==0: pg.click('.padmenu > button'); pg.wait_for_timeout(400)
        if name: pg.click(('.padbar-key' if phone else '.mk-grid button')+'[aria-label="%s"]'%name); pg.wait_for_timeout(300)
    def nib(i):
        if phone: pg.click('.padbar-ink'); pg.wait_for_timeout(300); pg.click('.padpop .pad-nib >> nth=%d'%i)
        else: pg.click('.mk-weights .pad-nib >> nth=%d'%i)
        pg.wait_for_timeout(200)
    menu('Pen')
    for y in (420,560):
        pg.mouse.move(400,y); pg.mouse.down(); pg.mouse.move(560,y+20,steps=10); pg.mouse.up(); pg.wait_for_timeout(500)
    menu('Select'); pg.mouse.click(480,430); pg.wait_for_timeout(200); pg.keyboard.down('Shift'); pg.mouse.click(480,570); pg.keyboard.up('Shift'); pg.wait_for_timeout(300)
    print('Shift-click on the pad:', pg.locator('.padsel-count').inner_text() if pg.locator('.padsel').count() else None, '| corners:', pg.locator('.pad-picked-corner').count())
    c=pg.locator('.pad-picked-corner.se').bounding_box(); n=len(patches)
    pg.mouse.move(c['x']+c['width']/2,c['y']+c['height']/2); pg.mouse.down(); pg.mouse.move(c['x']+150,c['y']+150,steps=10); pg.mouse.up(); pg.wait_for_timeout(600)
    print('scaled together: patches', len(patches)-n, '| first points scaled:', [round(p['geometry']['points'][-1][0]-p['geometry']['points'][0][0],3) for p in patches[n:] if 'geometry' in p])
    n=len(patches); pg.keyboard.press('Control+z'); pg.wait_for_timeout(600); print('one undo puts both back:', len(patches)-n, [round(p['geometry']['points'][-1][0]-p['geometry']['points'][0][0],3) for p in patches[n:] if 'geometry' in p], '| errors:', errs)
    b.close()
