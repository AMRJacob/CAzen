"""Punch list PDF (12/1): a location heading is never left alone at the foot of a page — it goes over with its first item."""
import sys; sys.argv=sys.argv[:1]
exec(open('t_punch.py').read().split('\nwith sync_playwright')[0])
import fitz
V='aaaaaaaa-0000-4000-8000-000000000001'
state['visits']=[{'id':V,'project_id':PROJ,'kind':'punch','visited_on':'2026-12-01','title':'Break test','widgets':{},'created_by':UID,'created_at':'2026-12-01T10:00:00Z','updated_at':'2026-12-01T10:00:00Z'}]
def mk(n,room,t,detail=None):
    o=ob(n,t,room=room,visit_id=V,detail=detail); o['created_at']=f'2026-12-01T10:{n:02d}:00Z'; return o
long='Note line that goes on a while to make the ribbon taller. '*6
results=[]
for pad in range(0,10):
    # Different amounts of text before the last heading, so it lands at different heights on page 1.
    state['obs']=[mk(k+1,f'Cabin 1 - Room {k+1}','Item '+str(k+1),long if k<pad else None) for k in range(9)]+[mk(30,'Cabin 2 - Living room','Clean floors')]
    with sync_playwright() as p:
        b=p.chromium.launch(channel='chrome'); ctx=b.new_context(accept_downloads=True,viewport={'width':1300,'height':950}); install(ctx,extra); signed_in(ctx); ctx.route(re.compile(r'.*/functions/v1/files.*'),files)
        pg=ctx.new_page()
        pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.locator('td.p-name, .p-card').first.click(); pg.wait_for_timeout(400)
        pg.goto(BASE+'#/field-notes/punch'); pg.wait_for_selector('.pb-list'); pg.locator('.pb-list').first.click(); pg.wait_for_selector('.pb-item'); pg.wait_for_timeout(500)
        pg.click('button:has-text("Export PDF")'); pg.wait_for_selector('.pe-pages img',timeout=20000); pg.wait_for_timeout(1200)
        with pg.expect_download() as d: pg.click('.pe button:has-text("Download")')
        doc=fitz.open(d.value.path())
        alone=[]
        for i,page in enumerate(doc):
            words=page.get_text('blocks')
            heads=[bl for bl in words if bl[4].strip().isupper() and 'CABIN' in bl[4] and bl[4].count('\n')<=1]
            for h in heads:
                below=[bl for bl in words if bl[1]>h[3]+2 and ('Item' in bl[4] or 'Clean floors' in bl[4]) and bl is not h]
                if not below: alone.append((i+1,h[4].strip()))
        results.append((pad,len(doc),alone)); b.close()
for r in results: print('long notes on',r[0],'items → pages',r[1],'| headings alone at a page foot:',r[2])
