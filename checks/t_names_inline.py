"""Attendees edited in place (12/2): click a name to edit its line; Add name starts an empty line; typing offers
known people and choosing one fills and keeps it; click away keeps; an empty new line goes."""
from common import *
import json, re
ANN='aaaa0000-0000-4000-8000-0000000000a1'
PEOPLE=[{'id':ANN,'project_id':PROJ,'name':'Ann Lee','company':'Owner','phone':None,'email':'ann@x.com'}]
OTHER=[{'id':'bbbb0000-0000-4000-8000-0000000000b1','project_id':'99999999-9999-4999-8999-999999999999','name':'Dana Rep','company':'Owner LLC','phone':None,'email':'dana@x.com'}]
V='00000000-0000-4000-8000-0000000000c1'
PAGES=[{'id':V,'project_id':PROJ,'kind':'visit','visited_on':'2026-11-24','visited_at':'09:00:00','title':'Walk','weather':'Sunny','names':'Ann Lee | Owner | ann@x.com','notes':'','photos':[],'photo_labels':{},'pad_id':None,'issued_id':None,'location':None,'widgets':{},'group_id':None,'group_name':None,'created_at':'2026-11-24T09:00:00Z'}]
posts=[]; patches=[]; vp=[]
def ppl(r): return OTHER if 'project_id=neq' in r.url else PEOPLE
def post(r): d=json.loads(r.post_data); posts.append(d); d=d[0] if isinstance(d,list) else d; return [{**d,'id':d.get('id') or 'cccc0000-0000-4000-8000-0000000000c9','project_id':PROJ}]
def patch(r): d=json.loads(r.post_data); patches.append(d); return [{**PEOPLE[0],**d}]
def vpatch(r): d=json.loads(r.post_data); vp.append(d); PAGES[0].update(d); return [PAGES[0]]
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':1440,'height':900})
    install(ctx,{'site_visits':lambda r:PAGES,'PATCH:site_visits':vpatch,'project_people':ppl,'POST:project_people':post,'PATCH:project_people':patch,'note_pads':[],'pad_marks':[],'observations':[],'observation_types':[],'notebook_layouts':lambda r:None}); signed_in(ctx)
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.locator('td.p-name, .p-card').first.click(); pg.wait_for_timeout(500)
    pg.goto(BASE+'#/field-notes/reports'); pg.wait_for_selector('.nb-toc li'); pg.wait_for_timeout(500)
    pg.locator('.nb-toc li > button').first.click(); pg.wait_for_selector('.nb-z-names'); pg.wait_for_timeout(500)
    # Click a name: its line opens in place.
    pg.click('.nb-name-text:has-text("Ann Lee")'); pg.wait_for_selector('.nb-name-edit')
    print('editing opens in place:',[pg.input_value(f'.nb-name-edit input[aria-label={k}]') for k in ('Name','Company','Email')],'| no window:',pg.locator('.nb-people-sheet, .nb-fix').count()==0)
    pg.fill('.nb-name-edit input[aria-label=Company]','City of LR'); pg.click('.nb-z-names h2'); pg.wait_for_timeout(700)
    print('click away keeps:',pg.locator('.nb-names li').all_inner_texts(),'| person patched:',patches[-1] if patches else None)
    # Add name: empty line, type, choose a match.
    pg.click('.nb-z-names button:has-text("Add name")'); pg.wait_for_selector('.nb-name-edit'); pg.keyboard.type('dan'); pg.wait_for_timeout(200)
    print('typing "dan" offers:',pg.locator('.nb-name-match .chip').all_inner_texts()); pg.click('.nb-name-match .chip'); pg.wait_for_timeout(700)
    print('after choosing:',pg.locator('.nb-names li').all_inner_texts(),'| added to project:',[x.get('name') if isinstance(x,dict) else x[0].get('name') for x in posts])
    # Add name, type new person with Enter.
    pg.click('.nb-z-names button:has-text("Add name")'); pg.keyboard.type('Kim Fox'); pg.keyboard.press('Tab'); pg.keyboard.type('Kinco'); pg.keyboard.press('Enter'); pg.wait_for_timeout(700)
    print('typed new:',pg.locator('.nb-names li').all_inner_texts())
    # Empty new line goes away.
    pg.click('.nb-z-names button:has-text("Add name")'); pg.click('.nb-z-names h2'); pg.wait_for_timeout(400)
    print('empty line gone:',pg.locator('.nb-name-edit').count()==0,'| count:',pg.locator('.nb-names li').count(),'| page names saved:',repr(PAGES[0]['names']))
    pg.locator('.nb-z-names').screenshot(path='names_inline.png'); print('errors:',errs); b.close()
