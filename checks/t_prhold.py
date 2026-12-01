"""PR drawings held back until approved: pending PR revisions are left out of the current set (the sheet shows its revision
from before), a sheet only in a pending PR is not listed; the Pending PRs switch shows them, marked; rejected never shows;
approved is ordinary. The same on the project manual."""
from common import *
import copy, t_fix
from urllib.parse import unquote
ex=copy.deepcopy(t_fix.extra)
S1=ex['sheets'][0]['id']; R1=ex['sheet_revisions'][0]['id']; path=ex['sheet_revisions'][0]['file_path']
IPR='66666666-6666-4666-8666-666666666662'; S2='44444444-4444-4444-8444-444444444442'
R2='55555555-5555-4555-8555-555555555552'; R3='55555555-5555-4555-8555-555555555553'
ex['issuances'].append({'id':IPR,'project_id':PROJ,'kind':'pr','number':'PR 1','title':'PR 1','issued_on':'2026-10-01'})
ex['sheets'].append(dict(ex['sheets'][0],id=S2,number='A-501',title='DETAILS'))
pr_iss={'kind':'pr','number':'PR 1','issued_on':'2026-10-01'}
REVS=ex['sheet_revisions']+[dict(ex['sheet_revisions'][0],id=R2,issuance_id=IPR,revision_index=1,revision_label='PR 1',title_at_rev='FLOOR PLAN (PR 1)',issuances=pr_iss),
                         dict(ex['sheet_revisions'][0],id=R3,sheet_id=S2,issuance_id=IPR,revision_index=0,revision_label='PR 1',title_at_rev='DETAILS',issuances=pr_iss)]
cs=ex['current_sheets'][0]
ex['current_sheets']=[dict(cs,revision_id=R2,revision_index=1,revision_label='PR 1',title='FLOOR PLAN (PR 1)',issuance_kind='pr',issuance_number='PR 1',issued_on='2026-10-01',revision_count=2),
                      dict(cs,sheet_id=S2,number='A-501',title='DETAILS',revision_id=R3,revision_label='PR 1',issuance_kind='pr',issuance_number='PR 1',issued_on='2026-10-01')]
state={'decision':None}
def forms(r):
    v={'pr.decision':state['decision']} if state['decision'] else {}
    return [{'id':'f0000000-0000-4000-8000-000000000001','project_id':PROJ,'kind':'pr','number':'PR-001','title':'Add floor box','values':v,'file_path':None,'issuance_id':IPR,'issued_by':UID,'issued_at':'2026-10-01T12:00:00Z'}]
def revs(r):
    u=unquote(r.url); rows=REVS
    for col in ('issuance_id','sheet_id'):
        m=re.search(col+r'=in\.\(([^)]*)\)',u)
        if m: ids=[x.strip('"') for x in m.group(1).split(',')]; rows=[x for x in rows if x[col] in ids]
    return sorted(rows,key=lambda x:-x['revision_index'])
ex['issued_forms']=forms; ex['sheet_revisions']=revs; ex['issued_form_links']=[]
seen=lambda pg: [' '.join(t.split()) for t in pg.locator('tr.opens').all_inner_texts()]
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); ctx=b.new_context(viewport={'width':1440,'height':900}); install(ctx,ex); signed_in(ctx)
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.click('td.p-name'); pg.wait_for_timeout(300)
    def drawings(label):
        pg.goto(BASE+'#/ca-logs'); pg.wait_for_timeout(800); pg.goto(BASE+'#/documents'); pg.wait_for_selector('tr.opens'); pg.wait_for_timeout(1500)
        print('   kept holds:',pg.evaluate("Object.entries(localStorage).filter(([k])=>k.includes('prHolds')).map(([k,v])=>v)"))
        sw=pg.locator('button.pending-switch'); print(f'{label}: rows {seen(pg)} | switch: {sw.inner_text() if sw.count() else "none"}')
    drawings('PR pending')
    pg.click('button.pending-switch'); pg.wait_for_timeout(700); print('  switch on:',seen(pg),'| tags:',pg.locator('.pending-tag').count())
    pg.locator('tr.opens').first.screenshot(path='prhold_row.png'); pg.screenshot(path='prhold.png')
    pg.reload(); pg.wait_for_selector('tr.opens'); pg.wait_for_timeout(900); print('  after reload, switch remembered:',pg.locator('button.pending-switch.on').count()==1)
    pg.click('button.pending-switch'); pg.wait_for_timeout(500)
    state['decision']='rejected'; drawings('PR rejected')
    state['decision']='approved'; drawings('PR approved')
    print('errors:',errs); b.close()
