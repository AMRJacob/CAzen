"""Pay applications: PDFs dropped and filed by their own number; the review (the math, what is billed,
the amount); a line marked down; a signature; certify writes the amount, signature and date on the PDF.
PDFS=a.pdf,b.pdf runs it on other applications instead of the two made-up ones (python3 make_payapps.py).
PREMIG=1 runs it against the database as it was before migration 0062: the review is kept with the PDF's
figures and the signature in the browser."""
import os, math
from paystand import *
pdfs=os.environ.get('PDFS','payapp1.pdf,payapp2.pdf').split(',')
PRE=bool(os.environ.get('PREMIG'))
be=PayBackend(contract=False, migrated=not PRE)
rev=lambda a: a.get('review') or (a.get('pdf_read') or {}).get('review') or {}
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':1440,'height':900}, accept_downloads=True); be.install(ctx)
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.click('td.p-name'); pg.wait_for_selector('.overview'); pg.goto(BASE+'#/pay'); pg.wait_for_selector('.pay-drop')
    print('no contract yet:',pg.inner_text('.pay-drop').replace('\n',' | ')[:70],'|',pg.inner_text('.pay-first')[:60])
    pg.set_input_files('input[type=file][multiple]',pdfs)
    pg.wait_for_function("document.querySelectorAll('.pay-reading li.done').length===%d"%len(pdfs), timeout=300000); pg.wait_for_timeout(400)
    print('contract set up from the cover sheet:',be.contracts[0]['original_sum'],'| retainage',be.contracts[0]['retainage_work'],'| schedule lines added:',len(be.sov))
    print('filed:',[(a['number'],a['period_to'],len(a['pdf_read']['sheet']),bool(a['pdf_read'].get('certAt'))) for a in be.apps],'| PDFs kept:',len(be.blobs))
    print('list:',[t.replace('\t',' | ') for t in pg.locator('.pay-apps tbody tr').all_inner_texts()])
    col=lambda: [pg.locator('.pay-apps tbody tr').nth(i).locator('.pay-pdf').inner_text().replace('\n',' ') for i in range(pg.locator('.pay-apps tbody tr').count())]
    cls=lambda i: pg.locator('.pay-apps tbody tr').nth(i).locator('.pay-pdf-btn').first.get_attribute('class')
    print('PDF column:',col(),'|',cls(0))
    pg.click('.pay-pdf-btn.read >> nth=0'); pg.wait_for_selector('.sheet-viewer.docked')
    with pg.expect_download() as dl: pg.click('.sheet-viewer.docked button:has-text("Download")')
    print('downloaded from the preview:',dl.value.suggested_filename,'| overlay switch there:',pg.inner_text('.sheet-viewer.docked .sv-overlay button'))
    pg.click('.sv-overlay button'); pg.wait_for_timeout(500); print('overlay: button now',repr(pg.inner_text('.sv-overlay button')),'| cover figures',pg.locator('.ps-zone.fig').count(),'| columns',pg.locator('.ps-zone.col').count(),'| page arrows',pg.locator('.sheet-viewer.docked button[aria-label="Next page"]').count())
    pg.locator('.ps-zone.col').first.click(button='right'); pg.wait_for_selector('.sv-zone-menu'); print(' right-click on a column:',pg.inner_text('.sv-zone-menu').replace('\n',' | ')); pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    pg.click('.sv-overlay button'); print(' hidden again:',pg.locator('.ps-zone').count(),repr(pg.inner_text('.sv-overlay button')))
    print('opens the PDF beside the list, not the review:',pg.locator('.payrev').count()==0,'|',pg.inner_text('.sheet-viewer.docked').split('\n')[0][:40]); pg.locator('.sheet-viewer.docked button:has-text("Close")').first.click()
    # read by an older reader: yellow, and Read again brings it up to date from the PDF on file, keeping its review
    be.apps[-1]['pdf_read']['reader']=1; be.apps[-1]['review']={'observed':{'x|y':10}}; p1=be.apps[0]['pdf_read'].pop('path')
    pg.reload(); pg.wait_for_selector('.pay-apps'); pg.wait_for_timeout(500); print('older read, and one with no PDF:',col(),'|',cls(0),'|',cls(1))
    be.apps[-1]['period_to']=be.apps[-1]['applied_on']='2020-01-01'; be.apps[-1]['pdf_read'].pop('appliedOn',None)
    pg.click('button:has-text("Read again")'); pg.wait_for_function("!document.querySelector('.pay-pdf-btn.stale')",timeout=120000); pg.wait_for_timeout(300)
    print('read again takes the dates from the PDF:',be.apps[-1]['period_to'],be.apps[-1]['applied_on'],be.apps[-1]['pdf_read'].get('appliedOn'))
    one=be.apps[-1]['pdf_read'].get('reader')
    # several out of date: one button reads them all
    for a in be.apps: a['pdf_read']['reader']=1
    be.apps[0]['pdf_read']['path']=p1
    pg.reload(); pg.wait_for_selector('.pay-pdf-head button'); print('batch button:',pg.inner_text('.pay-pdf-head button')); pg.click('.pay-pdf-head button')
    pg.wait_for_function("!document.querySelector('.pay-pdf-btn.stale')",timeout=240000); pg.wait_for_timeout(300); print('read all:',[a['pdf_read'].get('reader') for a in be.apps],'| button gone:',pg.locator('.pay-pdf-head button').count()==0)
    be.apps[-1]['pdf_read']['reader']=one; be.apps[0]['pdf_read'].pop('path')
    pg.reload(); pg.wait_for_selector('.pay-apps'); pg.wait_for_timeout(400)
    print('read again:',cls(0),'| reader',be.apps[-1]['pdf_read'].get('reader'),'| review kept:',be.apps[-1]['review'],'| PDFs in storage still',len(be.blobs))
    be.apps[-1]['review']={}
    if PRE: [a.pop('review',None) for a in be.apps]   # a database without the column hands no review back at all
    with pg.expect_file_chooser() as fc: pg.click('.pay-pdf-btn.none')
    fc.value.set_files(pdfs[0]); pg.wait_for_function("!document.querySelector('.pay-pdf-btn.none')",timeout=120000); pg.wait_for_timeout(300); print('PDF added to the one without:',col(),'| status kept:',be.apps[0]['status'])
    # the same PDF again asks before replacing
    pg.set_input_files('input[type=file][multiple]',pdfs[-1:]); pg.wait_for_selector('.pay-reading li.ask',timeout=120000); print('again:',pg.inner_text('.pay-reading li.ask').replace('\n',' | '))
    pg.click('.pay-reading li.ask button:has-text("Leave it")')
    pg.click('.pay-apps tbody tr >> nth=0'); pg.wait_for_selector('.payrev'); pg.wait_for_timeout(300)
    print('head:',pg.inner_text('.payrev-figures').replace('\n',' | '))
    pg.click('button:has-text("Previous pay app")'); pg.wait_for_timeout(300); a=pg.inner_text('.payrev-title h2'); print('previous →',a,'| previous again disabled:',pg.locator('button:has-text("Previous pay app")').is_disabled()); pg.keyboard.press('ArrowRight'); pg.wait_for_timeout(300); print('right arrow →',pg.inner_text('.payrev-title h2'),'| next disabled:',pg.locator('button:has-text("Next pay app")').is_disabled())
    pg.click('text=Show the cover sheet'); print('cover sheet, as the form:',[t.replace('\t',' ').strip() for t in pg.locator('.payrev-cover-lines tr').all_inner_texts()][:4],'…',pg.locator('.payrev-cover-co tbody tr').count(),'change order rows'); pg.click('text=Hide the cover sheet')
    print('math:',pg.inner_text('.payrev-verdict >> nth=0')); [print('  -',t.replace('\n',' / ')) for t in pg.locator('.payrev-issues li').all_inner_texts()]
    print('billed:',[t.replace('\t',' | ').replace('\n',' ') for t in pg.locator('.payrev-billed tbody tr').all_inner_texts()])
    pg.click('.payrev-issues button >> nth=0'); pg.wait_for_selector('.sheet-viewer.docked'); pg.wait_for_timeout(1200)
    box=lambda sel: pg.locator(sel).first.bounding_box()
    pg.wait_for_selector('.ps-mark.show'); m=box('.ps-mark.show'); v=box('.sheet-viewer.docked')
    print('highlight on the PDF:',pg.locator('.ps-mark.show').count(),'| in view:',v['y']<=m['y'] and m['y']+m['height']<=v['y']+v['height'],'| a row-wide band:',m['width']>v['width']*0.5)
    pg.locator('.payrev-issues li', has_text='line 7').locator('button:has-text("Show on the PDF")').click(); pg.wait_for_timeout(1500); print('cover line 7 highlighted:',pg.locator('.ps-mark.show').count())
    pg.locator('.payrev-issues li', has_text='This period:').locator('button:has-text("Show on the PDF")').click(); pg.wait_for_timeout(1500); print('column total highlighted:',pg.locator('.ps-mark.show').count())
    print('PDF beside:',pg.locator('.sheet-viewer.docked').count()==1,'| the review still fits:',pg.evaluate("(()=>{const r=document.querySelector('.payrev-head').getBoundingClientRect(),v=document.querySelector('.sheet-viewer.docked').getBoundingClientRect();return r.right<=v.left+1})()"))
    pg.screenshot(path='payreview_beside.png'); pg.locator('.sheet-viewer.docked button:has-text("Close")').first.click()
    pg.click('.payrev-all'); pg.wait_for_selector('.payrev-sheet'); print('full sheet: banded',pg.evaluate("getComputedStyle(document.querySelector('.payrev-sheet tbody tr:nth-child(2) td')).backgroundColor!==getComputedStyle(document.querySelector('.payrev-sheet tbody tr:nth-child(1) td')).backgroundColor"),'| changed rows:',pg.locator('.payrev-sheet tr.changed').count(),'| section cards:',pg.locator('.payrev-section').count()); pg.click('.payrev-all')
    print('stored materials:',pg.inner_text('.payrev-stored h4').replace('\n',' '),'|',[t.replace('\t',' | ') for t in pg.locator('.payrev-stored tbody tr').all_inner_texts()])
    row=pg.locator('.payrev-billed tbody tr').last; row.locator('input').fill('1'); row.locator('input').blur(); pg.wait_for_timeout(600)
    print('marked down:',row.inner_text().replace('\t',' | ').replace('\n',' '),'|',pg.inner_text('.payrev-certify').replace('\n',' | ')[:150])
    pg.screenshot(path='payreview.png',full_page=True)
    pg.click('button:has-text("Certify and sign")'); pg.wait_for_selector('.sig-pad'); pg.wait_for_timeout(800)
    box=pg.locator('.sig-pad').bounding_box(); pg.mouse.move(box['x']+30,box['y']+90); pg.mouse.down()
    for i in range(1,70): pg.mouse.move(box['x']+30+i*5,box['y']+90+40*math.sin(i/5.0))
    pg.mouse.up(); pg.click('button:has-text("Keep this signature")'); pg.wait_for_selector('.certify-sheet img.certify-mark'); pg.wait_for_timeout(400)
    sheet=pg.locator('.certify-sheet').bounding_box(); cv=pg.evaluate("(()=>{const c=document.querySelector('.certify-sheet canvas');return c.width/c.height})()")
    print('signature kept with the account:',bool(be.signature),'| in this browser:',bool(pg.evaluate("localStorage.getItem('cazen.signature')")),'| page shown in its own shape:',abs(sheet['width']/sheet['height']-cv)<0.01)
    was=be.signature; pg.click('.certify-bar button:has-text("Sign again")'); pg.wait_for_selector('.sig-pad'); box=pg.locator('.sig-pad').bounding_box(); pg.mouse.move(box['x']+40,box['y']+60); pg.mouse.down()
    for i in range(1,50): pg.mouse.move(box['x']+40+i*6,box['y']+60+30*math.cos(i/4.0))
    pg.mouse.up(); pg.click('button:has-text("Keep this signature")'); pg.wait_for_selector('.certify-sheet img.certify-mark'); pg.wait_for_timeout(400)
    print('signed again while certifying:',be.signature!=was,'| pad closed:',pg.locator('.sig-pad').count()==0)
    # drag the date a little, as on a form laid out differently
    d=pg.locator('.certify-text').nth(1).bounding_box(); pg.mouse.move(d['x']+10,d['y']+5); pg.mouse.down(); pg.mouse.move(d['x']+40,d['y']+5,steps=4); pg.mouse.up()
    print('date dragged:',round(pg.locator('.certify-text').nth(1).bounding_box()['x']-d['x']))
    # the contractor already typed the amount: right-click it to leave it off
    pg.locator('.certify-text').first.click(button='right'); pg.click('.certify-menu button'); print('amount left off:',pg.locator('.certify-text').count()==1,'|',pg.inner_text('.certify-off').replace('\n',' '))
    pg.click('.certify-off button'); print('put back:',pg.locator('.certify-text').count()==2); pg.locator('.certify-text').first.click(button='right'); pg.click('.certify-menu button')
    pg.screenshot(path='payreview_certify.png')
    with pg.expect_download() as dl: pg.click('button:has-text("Certify and download")')
    dl.value.save_as('payreview_signed.pdf'); pg.wait_for_selector('.payrev .tag:has-text("Certified")'); pg.wait_for_timeout(500)
    a=be.apps[-1]; print('downloaded:',dl.value.suggested_filename,'| status:',a['status'],a['certified_sum'],'| signed copy kept:',bool(rev(a).get('signedPath')),'| by',rev(a).get('signedBy'))
    print('certified:',pg.inner_text('.payrev-certify').replace('\n',' | '))
    pg.click('button:has-text("Uncertify")'); pg.click('.notice button.primary'); pg.wait_for_timeout(500); print('uncertified:',be.apps[-1]['status'],be.apps[-1]['certified_sum'],'| mark-down kept:',rev(be.apps[-1]).get('observed'))
    # deleting an application takes its PDFs out of storage with it
    before=len(be.blobs); pg.click('.payrev-tools button:has-text("Delete")'); print('delete asks:',pg.inner_text('.confirm-delete, .notice.warn, .card:has(button:has-text("Cancel"))').replace('\n',' | ')[:170] if pg.locator('button:has-text("Cancel")').count() else '?')
    pg.locator('button', has_text=re.compile('^Delete')).last.click(); pg.wait_for_selector('.pay-apps'); pg.wait_for_timeout(400)
    print('deleted: applications',[a['number'] for a in be.apps],'| PDFs in storage',before,'→',len(be.blobs))
    print('errors:',errs); b.close()
import subprocess
try:
    from PIL import Image
    subprocess.run(['pdftoppm','-r','80','-f','1','-l','1','-png','payreview_signed.pdf','payreview_signed'],check=True)
    im=Image.open('payreview_signed-1.png').convert('RGB'); blue=sum(1 for r,g,b_ in im.getdata() if b_>150 and r<90 and g<120)
    print('blue ink on the signed page:',blue>200,'(%d pixels)'%blue); os.remove('payreview_signed-1.png')
except Exception as e: print('(could not look at the signed page)',e)
try: print('amount left off the signed PDF, date still on it:',(lambda t: ('$154,900' not in t, 'December' in t or '202' in t))(subprocess.run(['pdftotext','-f','1','-l','1','payreview_signed.pdf','-'],capture_output=True,text=True).stdout))
except Exception as e: print(e)
try: print('signed PDF, page 1 text added:',[l for l in subprocess.run(['pdftotext','-f','1','-l','1','payreview_signed.pdf','-'],capture_output=True,text=True).stdout.split('\n') if '$' in l and l.count('.')==1][-1:], '| images on it:', subprocess.run(['pdfimages','-list','-f','1','-l','1','payreview_signed.pdf'],capture_output=True,text=True).stdout.count('image'))
except Exception as e: print('(pdftotext not here)',e)
