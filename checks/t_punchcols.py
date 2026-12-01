"""Punch list columns (Jacob, 12/1): right-click the headings to show columns such as Trade and Made by."""
from common import *
import json, re, sys
PH=len(sys.argv)>1 and sys.argv[1]=='phone'
V='eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee2'; OTHER='44444444-4444-4444-8444-444444444444'
page={'id':V,'project_id':PROJ,'kind':'punch','visited_on':'2026-12-01','visited_at':None,'title':'Walk','weather':None,'location':None,'notes':None,'names':None,'photos':[],'photo_labels':{},'cover_photo':None,'pad_id':None,'issued_id':None,'widgets':{},'created_at':'2026-12-01T12:00:00Z'}
def ob(n,title,**k):
    c=f'2026-11-2{n}T15:00:00Z'
    o={'id':f'00000000-0000-4000-8000-0000000000{n:02d}','project_id':PROJ,'set_id':None,'number':n,'ref':n,'type_id':None,'sheet_id':None,'revision_id':None,'region':None,'title':title,'detail':None,'status':'open','trade':None,'area':None,'observed_on':c[:10],'due_on':None,'photos':[],'created_by':UID,'created_at':c,'updated_at':c,'visit_id':V,'also_on':[],'on_punch':False,'room':'Room 104','tags':[]}
    o.update(k); return o
OBS=[ob(1,'Paint touch-up at door frame',trade='Painting',tags=['Owner item']),ob(2,'Door closer adjust',trade='Doors / Hardware',created_by=OTHER,status='closed'),ob(3,'Base missing',room='Room 210')]
extra={'site_visits':[page],'observations':OBS,'observation_types':[],'note_pads':[],'pad_marks':[],'observation_tags':[],
  'project_people':[],'project_people_on':[{'user_id':UID,'full_name':'Test Architect','email':'t@x'},{'user_id':OTHER,'full_name':'Pat Builder','email':'p@x'}]}
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); ctx=b.new_context(**(PHONE if PH else {'viewport':{'width':1300,'height':900}})); install(ctx,extra); signed_in(ctx)
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.locator('td.p-name, .p-card').first.click(); pg.wait_for_timeout(400)
    pg.goto(BASE+'#/field-notes/punch'); pg.wait_for_timeout(800)
    pg.screenshot(path='punchcols_list.png'); print('list page:', pg.locator('main').inner_text()[:300].replace('\n',' / '))
    pg.locator('text=Walk').first.click(); pg.wait_for_timeout(1500); pg.screenshot(path='punchcols_open.png'); print('opened:', pg.url, pg.locator('.pb-item').count())
    pg.wait_for_selector('.pb-colhead'); pg.wait_for_timeout(400)
    print('heading row:', pg.locator('.pb-colhead').inner_text().replace('\n',' | '), '| cells:', pg.locator('.pb-item .pb-col').count())
    if PH: pg.locator('.pb-colhead-pick').tap()
    else: pg.locator('.pb-colhead').click(button='right')
    pg.wait_for_selector('.pb-colmenu'); print('menu:', pg.locator('.pb-colmenu button').all_inner_texts())
    pg.click('.pb-colmenu button:has-text("Trade")'); pg.click('.pb-colmenu button:has-text("Made by")'); pg.click('.pb-colmenu button:has-text("Status")')
    pg.wait_for_timeout(400); pg.mouse.click(1250,880); pg.wait_for_timeout(300) if not PH else None
    if PH: pg.mouse.click(200,860); pg.wait_for_timeout(300)
    print('menu closed:', pg.locator('.pb-colmenu').count()==0, '| heading row:', pg.locator('.pb-colhead').inner_text().replace('\n',' | '))
    for li in pg.locator('.pb-item').all(): print('  row:', li.locator('.pb-item-t').inner_text(), '|', li.locator('.pb-col').all_inner_texts(), '| sub:', li.locator('.pb-item-sub').all_inner_texts())
    if not PH:
        pg.locator('.pb-group-h').first.click(button='right'); pg.wait_for_timeout(200); print('location heading right-click opens it too:', pg.locator('.pb-colmenu').count()==1); pg.wait_for_timeout(400); pg.mouse.click(1250,880)
    pg.screenshot(path='punchcols_phone.png' if PH else 'punchcols.png')
    print('errors:', errs); b.close()
