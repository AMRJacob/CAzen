"""Pay applications: a reading made by an earlier reader is brought up to date on its own when the page is
opened — from the PDF already on file, with the review's corrections, ignored findings and headings left
standing — and a reading the current reader would only make worse is left as it is."""
import copy
from paystand import *
be=PayBackend(contract=False)
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':1440,'height':900}); be.install(ctx)
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.click('td.p-name'); pg.wait_for_selector('.overview'); pg.goto(BASE+'#/pay'); pg.wait_for_selector('.pay-drop')
    pg.set_input_files('input[type=file][multiple]',['payapp1.pdf','payapp2.pdf']); pg.wait_for_function("document.querySelectorAll('.pay-reading li.done').length===2",timeout=300000); pg.wait_for_timeout(500)
    a1,a2=[a for a in sorted(be.apps,key=lambda a:a['number'])]
    good=copy.deepcopy(a2['pdf_read']); reader=good['reader']; path=good['path']
    # Application 2 as an earlier reader left it: a figure read in pieces (a row that no longer adds up),
    # and on its review a correction, a finding set aside and a row made a heading.
    r=a2['pdf_read']['sheet'][1]; was=r['D']; r['D']=0; a2['pdf_read']['reader']=reader-1
    row=a2['pdf_read']['sheet'][2]; key='row:%s|%s:G'%(row['item'],''.join(c for c in row['name'].lower() if c.isalnum()))
    a2['review']={'fixes':{key:140000},'ignored':['retainage'],'heads':{'id:'+a2['pdf_read']['sheet'][3]['id']:True}}
    # Application 1: an earlier reader's too, sound, with one line more than the reader now makes of the PDF.
    a1['pdf_read']['reader']=reader-1; a1['pdf_read']['sheet'][0]['G']+=500   # (a broken row, so it is tried)
    extra=dict(a1['pdf_read']['sheet'][-1]); extra['item']='999'; extra['name']='A line only the old reading has'; extra.pop('id',None); a1['pdf_read']['sheet'].append(extra)
    a1['pdf_read']['sheet'][0]['G']-=500; a1['pdf_read']['g702']=dict(a1['pdf_read'].get('g702') or {},earnedLessRetainage=1,due=5,previousCertificates=1)  # a cover that fails a sum
    n1=len(a1['pdf_read']['sheet']); files=len(be.blobs); read1=a1['pdf_read']['read_at']
    pg.reload(); pg.wait_for_selector('.pay-apps')
    for _ in range(240):
        pg.wait_for_timeout(500)
        if all(a['pdf_read'].get('reader')==reader for a in be.apps): break
    pg.wait_for_timeout(1500)
    a1,a2=[a for a in sorted(be.apps,key=lambda a:a['number'])]
    print('application 2 read again unasked: reader',a2['pdf_read']['reader'],'| the broken figure',0,'->',a2['pdf_read']['sheet'][1]['D'],'(was',was,')','| same PDF',a2['pdf_read']['path']==path,'| files in storage',files,'->',len(be.blobs))
    print(' its review as it was:',a2['review'])
    print('application 1 left as it was (the new reading had fewer lines): reader',a1['pdf_read']['reader'],'| lines',n1,'->',len(a1['pdf_read']['sheet']),'| read_at unchanged',a1['pdf_read']['read_at']==read1)
    print(' nothing left yellow:',pg.locator('.pay-pdf-btn.stale').count()==0)
    pg.click('.pay-apps tbody tr >> nth=0'); pg.wait_for_selector('.payrev'); pg.click('.payrev-all'); pg.wait_for_selector('.payrev-sheet')
    print(' on the review: corrected cell',pg.locator('.payrev-sheet [data-fig="cell:2:G"]').inner_text(),'| headings',pg.locator('.payrev-sheet-head').count(),'| set aside',pg.locator('.payrev-ignored').count())
    print('page errors:',errs); b.close()
