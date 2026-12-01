"""Removing a tag (Jacob, 12/1): an × on the trade chip clears the trade; an × on an offered tag takes it off the
project's observations that carry it (after asking), and off the list."""
from common import *
from t_fix import extra as sheets
import json, re
def ob(n,title,**k):
    c=f'2026-11-2{n}T15:00:00Z'
    o={'id':f'00000000-0000-4000-8000-0000000000{n:02d}','project_id':PROJ,'set_id':None,'number':n,'ref':n,'type_id':None,'sheet_id':None,'revision_id':None,'region':None,'title':title,'detail':None,'status':'open','trade':None,'area':None,'observed_on':c[:10],'due_on':None,'photos':[],'created_by':UID,'created_at':c,'updated_at':c,'visit_id':None,'also_on':[],'on_punch':False,'room':None,'tags':[]}
    o.update(k); return o
state={'obs':[ob(1,'Paint touch-up',tags=['Owner item']),ob(3,'Ceiling tile stained',tags=['Owner item','Rework'])],'patches':[]}
def patch_obs(r):
    p=json.loads(r.post_data); i=re.search(r'id=eq\.([0-9a-f-]+)',r.url).group(1); state['patches'].append((i,p))
    state['obs']=[{**o,**p} if o['id']==i else o for o in state['obs']]; return []
extra=dict(sheets); extra.update({'observations':lambda r: [o for o in state['obs'] if not re.search(r'[?&]id=eq\.',r.url) or o['id']==re.search(r'[?&]id=eq\.([0-9a-f-]+)',r.url).group(1)],'POST:observations':lambda r: [],'PATCH:observations':patch_obs,
  'observation_types':[],'observation_tags':[],'site_visits':lambda r: state.setdefault('v',[]),'POST:site_visits':lambda r: (state.setdefault('v',[]).extend(json.loads(r.post_data) if isinstance(json.loads(r.post_data),list) else [json.loads(r.post_data)]), [])[1],'note_pads':[],'pad_marks':[],'project_people':[]})
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); ctx=b.new_context(viewport={'width':1440,'height':950}); install(ctx,extra); signed_in(ctx)
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.click('td.p-name'); pg.wait_for_timeout(300); pg.goto(BASE+'#/field-notes/punch'); pg.wait_for_selector('.pb-new'); pg.wait_for_timeout(300)
    pg.fill('.pb-new-row input[aria-label=Name]','Walk'); pg.click('.pb-new-row button.primary'); pg.wait_for_selector('.pb-add'); pg.wait_for_timeout(300)
    pg.locator('.pb-title').fill('Door binds'); pg.click('.pb-add button:has-text("Details")'); pg.wait_for_selector('.obs-quads'); pg.wait_for_timeout(300)
    print('meta chips:', pg.locator('.obs-meta button').all_inner_texts()); pg.screenshot(path='untag0.png'); pg.locator('.obs-meta .obs-tag-open').first.click(); pg.wait_for_timeout(250); print('panels:', pg.locator('.obs-tags').count())
    print('trade panel headings:', pg.locator('.obs-tags .obs-div-h').all_inner_texts()[:4], '| issues offered:', pg.locator('.obs-tag-issues .chip').count())
    pg.locator('.obs-tags .obs-tag-trades .chip:has-text("Doors / Hardware")').first.click(); pg.wait_for_timeout(150)
    print('picked:', pg.locator('.obs-meta .obs-tag-open').first.inner_text(), '| × shown:', pg.locator('.obs-trade-x').count())
    pg.click('.obs-trade-x'); pg.wait_for_timeout(150)
    print('after ×:', pg.locator('.obs-meta .obs-tag-open').first.inner_text(), '| × shown:', pg.locator('.obs-trade-x').count())
    pg.click('.obs-tag-add'); pg.wait_for_timeout(200)
    print('offered tags:', pg.locator('.obs-tag-offer .obs-tag-pick').all_inner_texts())
    pg.locator('.obs-tag-offer:has-text("Rework") .obs-tag-x').click(); pg.wait_for_timeout(150)
    print('asks:', pg.locator('.obs-tag-drop span').inner_text())
    pg.screenshot(path='untag.png')
    pg.click('.obs-tag-drop button:has-text("Remove")'); pg.wait_for_timeout(1500)
    print('offered after:', pg.locator('.obs-tag-offer .obs-tag-pick').all_inner_texts(), '| sent:', [(i[-2:],p_.get('tags')) for i,p_ in state['patches']])
    print('errors:', errs); b.close()
