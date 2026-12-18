"""Issuing a field report twice from its page (Jacob, 12/18: the OAC report re-issued from the same screen went out dated
the day it was issued, with no time or weather): after issuing, the form goes back to the page's day, time and weather,
and issuing again replaces the one just issued, keeping its number."""
exec(open('t_closing.py').read().split("with sync_playwright() as p:")[0])
visit['visited_on']='2026-12-14'; visit['visited_at']='14:00:00'; visit['weather']='Mostly Cloudy'
issued=[]
def post_issued(r):
    row=json.loads(r.post_data); row=row[0] if isinstance(row,list) else row
    row.setdefault('id','ffffffff-0000-4000-8000-%012d'%(len(issued)+1)); row.setdefault('issued_at','2026-12-18T20:19:41Z'); issued.insert(0,row); return [row]
def patch_issued(r):
    row=json.loads(r.post_data); issued[0].update(row); issued.append({'replaced':row}); return [issued[0]]
extra['issued_forms']=lambda r: [x for x in issued if 'replaced' not in x]
extra['POST:issued_forms']=post_issued; extra['PATCH:issued_forms']=patch_issued
import fitz
def dates(path):
    t=' '.join(' '.join(p_.get_text().split()) for p_ in fitz.open(path))
    m=re.search(r'DATE:\s*(\S+)',t); w=re.search(r'WEATHER:\s*(.{0,20})',t); tm=re.search(r'TIME:\s*(\S+ ?[AP]M)?',t); n=re.search(r'FR-\d+',t)
    return (m and m.group(1), tm and tm.group(1), w and w.group(1).strip(), n and n.group(0))
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); ctx=b.new_context(viewport={'width':1440,'height':1000},accept_downloads=True); install(ctx,extra); signed_in(ctx)
    ctx.route(re.compile(r'.*/functions/v1/files.*'), lambda r: r.fulfill(status=200,content_type='application/json',body=json.dumps({'url':'https://stand-in.supabase.co/blob/a.jpg','key':'k','configured':True})))
    ctx.route(re.compile(r'.*/blob/.*'), lambda r: r.fulfill(status=200,content_type='image/jpeg',body=J['a']))
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.click('td.p-name'); pg.wait_for_timeout(300)
    pg.goto(BASE+'#/field-notes/reports'); pg.wait_for_selector('.nb-toc button'); pg.click('.nb-toc li > button'); pg.wait_for_selector('.nb-page')
    pg.click('button:has-text("Make the field report")'); pg.wait_for_selector('.ir-obs'); pg.wait_for_timeout(2500)
    with pg.expect_download(timeout=40000) as d: pg.click('button:has-text("Issue & download")')
    print('first issue (date, time, weather, number):', dates(d.value.path()))
    pg.wait_for_timeout(1500)
    print('  then:', pg.locator('.notice, .status, p.ok').first.inner_text()[:120] if pg.locator('.notice, .status, p.ok').count() else '', '| replace chosen:', pg.locator('select.ir-replace').input_value() != '')
    print('  button now:', pg.locator('.actions button.primary').first.inner_text())
    with pg.expect_download(timeout=40000) as d: pg.locator('.actions button.primary').first.click()
    print('issued again from the same screen:', dates(d.value.path()), '| a replacement, not a new one:', len([x for x in issued if 'replaced' in x])==1 and len([x for x in issued if 'replaced' not in x])==1)
    pg.wait_for_timeout(1000); print('  after the second:', pg.locator('.error-text, .notice').all_inner_texts()[:3])
    print('  one issue then one replacement of it, no second number:', [('replace' if 'replaced' in x else 'issue', (x.get('number') or (x.get('replaced') or {}).get('number'))) for x in issued])
    print('errors:', errs); b.close()
