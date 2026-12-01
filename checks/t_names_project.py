"""Attendees are project specific (12/1): the picker lists this project's people and names from this project's
earlier pages only; someone from another project is offered only as a fill-in while a new name is typed."""
from common import *
import json, re
ANN='aaaa0000-0000-4000-8000-0000000000a1'
PEOPLE=[{'id':ANN,'project_id':PROJ,'name':'Ann Lee','company':'Owner','phone':None,'email':'ann@x.com'}]
OTHER=[{'id':'bbbb0000-0000-4000-8000-0000000000b1','project_id':'99999999-9999-4999-8999-999999999999','name':'Dana Rep','company':'Owner LLC','phone':None,'email':'dana@x.com'}]
PAGES=[{'id':'00000000-0000-4000-8000-0000000000c1','project_id':PROJ,'kind':'visit','visited_on':'2026-11-24','visited_at':'09:00:00','title':'Walk','weather':'Sunny','names':'Bo Ray | GC | bo@x.com','notes':'','photos':[],'photo_labels':{},'pad_id':None,'issued_id':None,'location':None,'widgets':{},'group_id':None,'group_name':None,'created_at':'2026-11-24T09:00:00Z'}]
def ppl(r): return OTHER if 'project_id=neq' in r.url else PEOPLE
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':1440,'height':900})
    install(ctx,{'site_visits':lambda r:PAGES,'project_people':ppl,'POST:project_people':lambda r:[],'note_pads':[],'pad_marks':[],'observations':[],'observation_types':[],'notebook_layouts':lambda r:None}); signed_in(ctx)
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.locator('td.p-name, .p-card').first.click(); pg.wait_for_timeout(500)
    pg.goto(BASE+'#/field-notes/reports'); pg.wait_for_selector('.nb-toc li'); pg.wait_for_timeout(500)
    pg.locator('.nb-toc li > button').first.click(); pg.wait_for_selector('.nb-z-names'); pg.wait_for_timeout(500)
    pg.click('.nb-z-names button:has-text("Add name")'); pg.wait_for_selector('.nb-people-sheet'); pg.wait_for_timeout(400)
    print('headings:',pg.locator('.nb-people-sheet h4').all_inner_texts(),'| names offered:',pg.locator('.nb-people-sheet .nb-person-name').all_inner_texts())
    pg.click('text=+ Add name to list'); pg.fill('.nb-person-new input[placeholder=Name]','dan'); pg.wait_for_timeout(200)
    print('typing "dan" offers:',pg.locator('.nb-person-match .chip').all_inner_texts()); pg.click('.nb-person-match .chip')
    print('filled:',pg.input_value('.nb-person-new input[placeholder=Name]'),'/',pg.input_value('.nb-person-new input[placeholder=Company]'),'/',pg.input_value('.nb-person-new input[placeholder=Email]'))
    pg.locator('.nb-people-sheet').screenshot(path='names_project.png'); print('errors:',errs); b.close()
