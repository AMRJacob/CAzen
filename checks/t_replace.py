"""Replace an issued document (12/1): pick an earlier one, it takes that number; issuing updates that entry, not a new one.
"""
from common import *
import io
from PIL import Image
def jpg(c): im=Image.new('RGB',(1200,900),c); b_=io.BytesIO(); im.save(b_,'JPEG'); return b_.getvalue()
J={'a':jpg('#6b7f6a'),'b':jpg('#8a3b2c'),'c':jpg('#2f3a52')}
V='eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1'; day=time.strftime('%Y-%m-%d')
visit={'id':V,'project_id':PROJ,'kind':'visit','visited_on':day,'visited_at':'10:00:00','title':'Walk','weather':None,'location':None,'notes':'1. Site\n  a. Cleared.','names':None,'photos':[],'photo_labels':{},'cover_photo':None,'pad_id':None,'issued_id':None,'widgets':{},'created_at':f'{day}T12:00:00Z'}
O={'id':'00000000-0000-4000-8000-000000000001','project_id':PROJ,'set_id':None,'number':1,'ref':1,'type_id':None,'sheet_id':None,'revision_id':None,'region':None,'title':'New ramps being poured ASAP','detail':'Discuss.','status':'open','trade':None,'area':None,'observed_on':day,'due_on':None,'photos':['r2:p/a.jpg','r2:p/b.jpg','r2:p/c.jpg'],'created_by':UID,'created_at':f'{day}T12:00:00Z','updated_at':f'{day}T12:00:00Z','visit_id':V,'also_on':[],'on_punch':False,'room':'Marina boat ramp','tags':[]}
state={'issued':[{'id':'99999999-9999-4999-8999-999999999991','project_id':PROJ,'kind':'field_report','number':'FR-001','title':'11/30/2026','values':{'fr.number':'FR-001','fr.date':'11/30/2026','doc.source':V},'file_path':'r2:old.pdf','issued_by':UID,'issued_at':'2026-11-30T15:00:00Z'}],'patches':[],'posts':[]}
def patch_if(r):
    p_=json.loads(r.post_data); state['patches'].append((r.url,p_)); return []
def post_if(r):
    state['posts'].append(json.loads(r.post_data)); return []
extra={'site_visits':[visit],'observations':[O],'observation_types':[],'note_pads':[],'pad_marks':[],'project_people':[],'issued_forms':lambda r: state['issued'],'PATCH:issued_forms':patch_if,'POST:issued_forms':post_if}
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); ctx=b.new_context(viewport={'width':1440,'height':1000},accept_downloads=True); install(ctx,extra); signed_in(ctx)
    def files(r):
        body=json.loads(r.request.post_data or '{}'); m=re.search(r'([abc])\.jpg',body.get('key') or ''); k=m.group(1) if m else 'a'
        r.fulfill(status=200,content_type='application/json',body=json.dumps({'url':f'https://stand-in.supabase.co/blob/{k}.jpg','key':'k','configured':True}))
    ctx.route(re.compile(r'.*/functions/v1/files.*'), files)
    ctx.route(re.compile(r'.*/blob/.*'), lambda r: r.fulfill(status=200,content_type='image/jpeg',body=J.get((r.request.url.split('/')[-1] or 'a')[:1],J['a'])))
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.click('td.p-name'); pg.wait_for_timeout(300)
    pg.goto(BASE+'#/field-notes/reports'); pg.wait_for_selector('.nb-toc button'); pg.click('.nb-toc li > button'); pg.wait_for_selector('.nb-page')
    pg.click('button:has-text("Make the field report")'); pg.wait_for_selector('.ir-obs'); pg.wait_for_timeout(1500)
    pg.wait_for_selector('.ir-replace'); print('choices:', pg.locator('.ir-replace option').all_inner_texts())
    print('number before:', pg.evaluate("[...document.querySelectorAll('input,textarea')].map(i=>i.value).find(v=>/^FR-/.test(v))||null"))
    pg.wait_for_timeout(500); print('made again from the same page — replace chosen already:', pg.locator('.ir-replace').input_value().endswith('991'))
    print('button:', pg.locator('.actions .primary').inner_text(), '| status:', pg.locator('.notice').first.inner_text())
    with pg.expect_download(timeout=40000) as d: pg.click('.actions .primary')
    pg.wait_for_timeout(1500)
    print('file:', d.value.suggested_filename)
    print('new rows posted:', len(state['posts']), '| entry updated:', [(u.split('id=eq.')[-1][-2:], p_.get('number'), p_.get('file_path','')[:40], p_['values'].get('doc.source')==V, p_['values'].get('doc.first_issued_at'), bool(p_['values'].get('doc.replaced_at'))) for u,p_ in state['patches']])
    print('status:', pg.locator('.notice').first.inner_text(), '| back to new:', pg.locator('.ir-replace').input_value()=='')
    print('errors:',errs); b.close()
