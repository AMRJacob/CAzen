"""Field report participants table (12/3): columns share the width by need, a notice says what would be cut, and smaller type can be chosen."""
from common import *
V='eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee2'; day=time.strftime('%Y-%m-%d')
def visit(names): return {'id':V,'project_id':PROJ,'kind':'visit','visited_on':day,'visited_at':'10:00:00','title':'Walk','weather':None,'location':None,'notes':'1. Site\n  a. Cleared.','names':names,'photos':[],'photo_labels':{},'cover_photo':None,'pad_id':None,'issued_id':None,'widgets':{},'created_at':f'{day}T12:00:00Z'}
import fitz
def run(names, tick):
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); ctx=b.new_context(viewport={'width':1440,'height':1000},accept_downloads=True)
    install(ctx,{'site_visits':[visit(names)],'observations':[],'observation_types':[],'note_pads':[],'pad_marks':[],'project_people':[],'issued_forms':[]}); signed_in(ctx)
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.click('td.p-name'); pg.wait_for_timeout(300)
    pg.goto(BASE+'#/field-notes/reports'); pg.wait_for_selector('.nb-toc button'); pg.click('.nb-toc li > button'); pg.wait_for_selector('.nb-page')
    pg.click('button:has-text("Make the field report")'); pg.wait_for_timeout(2500)
    warn=pg.locator('.ir-table-warn'); shown=warn.count()>0
    msg=warn.inner_text() if shown else ''
    if tick and shown: pg.locator('.ir-fit input').check(); pg.wait_for_timeout(1500)
    gone=pg.locator('.ir-table-warn p').count()==0
    with pg.expect_download(timeout=40000) as d: pg.click('button:has-text("Issue & download")')
    txt=fitz.open(d.value.path())[0].get_text()
    b.close(); return shown,msg,gone,txt,errs
s,m,g,t,e=run('Kennedy Stockton | Carson & Associates | kstockton@carson.com\nJacob | AMR Architects | j@amr-architects.com',False)
print('ordinary names: notice', s, '| full name in PDF:', 'Kennedy Stockton' in t, '| errors', e)
s,m,g,t,e=run('Maximiliana Featherstonehaugh-Worthington | Extremely Long Construction Company Holdings LLC | maximiliana.featherstonehaugh@extremelylongconstruction.com\nJacob | AMR Architects | j@amr-architects.com',True)
print('long name: notice', s, repr(m[:160]), '| gone after ticking:', g, '| full name in PDF:', 'Featherstonehaugh-Worthington' in t.replace('\n',''), '| errors', e)
print('  label:', 'won’t be enough on its own' in m)
s,m,g,t,e=run('Maximiliana Featherstonehaugh | Long Construction Company LLC | maximiliana.f@longconstruction.com\nJacob | AMR Architects | j@amr-architects.com',True)
print('middle case: notice', s, '| gone after ticking:', g, '| full name in PDF:', 'Maximiliana Featherstonehaugh' in t, '| errors', e)
