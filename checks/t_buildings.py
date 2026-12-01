"""Buildings on observations (Jacob, 11/30): chosen on the form from those already named on the project, or typed;
the list narrowed to one building, and grouped under a heading per building. "phone" for a phone-sized window."""
from common import *
import json, sys
PHONE=len(sys.argv)>1 and sys.argv[1]=='phone'
TYPES=[{'id':'t-nc','name':'Non-conforming','is_punch':False,'position':0}]
def ob(n,title,area,trade=None):
    c=f'2026-11-2{n%9}T15:00:00Z'
    return {'id':f'00000000-0000-4000-8000-0000000000{n:02d}','project_id':PROJ,'set_id':None,'number':n,'ref':n,'type_id':'t-nc','sheet_id':None,'revision_id':None,'region':None,'title':title,'detail':None,'status':'open','trade':trade,'area':area,'observed_on':c[:10],'due_on':None,'photos':[],'created_by':UID,'created_at':c,'updated_at':c,'visit_id':None,'also_on':[],'on_punch':False}
OBS=[ob(1,'Sealant at storefront','Bldg 10','Glazing'),ob(2,'Cracked block','Bldg 2','Masonry'),ob(3,'Door closer','bldg 2'),ob(4,'Grading at walk',None)]
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(**({'viewport':{'width':402,'height':874},'is_mobile':True,'has_touch':True} if PHONE else {'viewport':{'width':1366,'height':900}}))
    sent=[]
    def post(r):
        row=json.loads(r.post_data); row=row[0] if isinstance(row,list) else row; sent.append(row); return row
    install(ctx,{'site_visits':[],'observations':lambda r:OBS,'observation_types':TYPES,'POST:observations':post,'note_pads':[],'pad_marks':[],'project_people':[],'observation_tags':[]}); signed_in(ctx)
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.locator('td.p-name, .p-card').first.click(); pg.wait_for_timeout(500)
    pg.goto(BASE+'#/field-notes/observations'); pg.wait_for_selector('.obs-building-bar'); pg.wait_for_timeout(500)
    chips=lambda: [c.replace('\n',' ') for c in pg.locator('.obs-building-bar .chip').all_inner_texts()]
    titles=lambda: pg.locator('.obs-title').all_inner_texts()
    print('chips:', chips())
    pg.click('.obs-building-bar .chip:has-text("Bldg 2")'); pg.wait_for_timeout(200); print('Bldg 2:', titles())
    pg.click('.obs-building-bar .chip:has-text("No building")'); pg.wait_for_timeout(200); print('No building:', titles())
    pg.click('.obs-building-bar .chip:has-text("All buildings")'); pg.check('.obs-group-toggle input'); pg.wait_for_timeout(200)
    print('grouped:', [h.replace('\n',' ') for h in pg.locator('.obs-building-head').all_inner_texts()], titles())
    pg.screenshot(path='buildings_list.png', full_page=True)
    pg.click('.tabs [role=tab]:has-text("Punch list")'); pg.wait_for_timeout(200); print('punch tab, grouped:', pg.locator('.obs-building-head').all_inner_texts(), '|', pg.locator('.card.muted').all_inner_texts())
    pg.click('.tabs [role=tab]:has-text("All")')
    # The form: the building chip offers what the project names; typing a spelling in use joins it.
    pg.click('button:has-text("New observation")'); pg.wait_for_selector('.obs-form')
    print('no building chip until one is set:', pg.locator('.obs-building-open').count())
    pg.click('.obs-tag-add'); print('offered:', pg.locator('.obs-buildings .obs-tag-trades').first.locator('.chip').all_inner_texts())
    pg.fill('.obs-tag-search','bldg   10'); pg.wait_for_timeout(100); print('search shows:', pg.locator('.obs-buildings .obs-tag-trades').first.locator('.chip').all_inner_texts())
    pg.locator('.obs-buildings .chip:has-text("Bldg 10")').first.click(); pg.wait_for_timeout(150)
    print('after typing "bldg 10":', pg.locator('.obs-building-open').inner_text())
    pg.screenshot(path='buildings_form.png')
    pg.fill('.obs-title-box','Missing flashing'); pg.click('.obs-form button:has-text("Keep it")'); pg.wait_for_timeout(1200)
    print('sent:', [(r.get('title'), r.get('area')) for r in sent])
    # A new one today starts in the building last chosen.
    pg.click('button:has-text("New observation")'); pg.wait_for_selector('.obs-form'); print('next starts in:', pg.locator('.obs-building-open').inner_text())
    pg.click('.obs-tag-add'); pg.fill('.obs-tag-search','Annex'); pg.click('.obs-tag-new:has-text("Building")'); pg.wait_for_timeout(100)
    print('new building:', pg.locator('.obs-building-open').inner_text())
    pg.click('.obs-buildings .chip:has-text("Annex")'); print('chosen again clears it:', pg.locator('.obs-building-open').count())
    print('errors:', errs); b.close()
