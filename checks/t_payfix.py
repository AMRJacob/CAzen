"""Pay applications: any figure taken from the PDF, asked about with a right-click — where it was read,
a correction typed over it, its tag moved in the reading setup. A correction is kept with the review:
the checks use it, the figure is marked, reading the PDF again leaves it standing, and it can be put back."""
from paystand import *
be=PayBackend(contract=False)
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':1440,'height':900}); be.install(ctx)
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.click('td.p-name'); pg.wait_for_selector('.overview'); pg.goto(BASE+'#/pay'); pg.wait_for_selector('.pay-drop')
    pg.set_input_files('input[type=file][multiple]',['payapp1.pdf','payapp2.pdf']); pg.wait_for_function("document.querySelectorAll('.pay-reading li.done').length===2",timeout=300000); pg.wait_for_timeout(300)
    pg.click('.pay-apps tbody tr >> nth=0'); pg.wait_for_selector('.payrev'); pg.wait_for_timeout(300)
    issues=lambda: (pg.inner_text('.payrev-verdict >> nth=0'),[t.split('\n')[0][:70] for t in pg.locator('.payrev-issues li').all_inner_texts()])
    menu=lambda: [t for t in pg.locator('.payrev-menu button').all_inner_texts()]
    print('application 2:',issues())
    pg.click('.payrev-all'); pg.wait_for_selector('.payrev-sheet')
    cell=lambda row,col: pg.locator('.payrev-sheet [data-fig="cell:%d:%s"]'%(row,col))
    # a row's figure: where it was read, and a correction
    cell(2,'G').click(button='right'); pg.wait_for_selector('.payrev-menu')
    print('right-click on line 3, to date:',pg.inner_text('.payrev-menu-title'),'|',menu())
    pg.click('.payrev-menu button:has-text("Show where it was read")'); pg.wait_for_selector('.ps-mark.show'); pg.wait_for_timeout(600)
    m=pg.locator('.ps-mark.show').first.bounding_box(); v=pg.locator('.sheet-viewer.docked').bounding_box()
    print(' shown on the PDF: a box the size of the figure',m['width']<v['width']*0.2,'| marks',pg.locator('.ps-mark.show').count())
    pg.locator('.sheet-viewer.docked button:has-text("Close")').first.click()
    cell(2,'G').click(button='right'); pg.click('.payrev-menu button:has-text("Correct this figure")'); pg.wait_for_selector('.payrev-fix')
    print(' correction box:',pg.inner_text('.payrev-fix strong'),'| stands at',pg.input_value('.payrev-fix input'))
    pg.fill('.payrev-fix input','140,000'); pg.click('.payrev-fix .primary-lite'); pg.wait_for_selector('.payrev-fix',state='detached'); pg.wait_for_timeout(500)
    print(' corrected:',issues(),'| marked:',cell(2,'G').get_attribute('class'),'|',cell(2,'G').get_attribute('title'))
    print(' kept with the review, the reading untouched:',be.apps[-1]['review'].get('fixes'),'| reading still',be.apps[-1]['pdf_read']['sheet'][2]['G'])
    print(' note:',pg.inner_text('.payrev-setup >> nth=0').replace('\n',' | '))
    # the whole row from where only the row is known, the grand total, a cover line
    pg.locator('.payrev-billed tr[data-row="2"] .payrev-name').click(button='right'); print('right-click on a billed line:',pg.inner_text('.payrev-menu-title'),'|',menu())
    pg.click('.payrev-menu button:has-text("Correct this row")'); pg.wait_for_selector('.payrev-fix'); print(' row box:',[t.split('\n')[0] for t in pg.locator('.payrev-fix label').all_inner_texts()],'| corrected one says:',pg.locator('.payrev-fix label').nth(4).inner_text().split('\n')[-1])
    pg.click('.payrev-fix button:has-text("Cancel")')
    pg.locator('.payrev-sheet [data-fig="total:E"]').click(button='right'); pg.click('.payrev-menu button:has-text("Correct this figure")'); pg.fill('.payrev-fix input','150000'); pg.keyboard.press('Enter'); pg.wait_for_selector('.payrev-fix',state='detached'); pg.wait_for_timeout(500)
    print('grand total corrected:',issues())
    pg.click('text=Show the cover sheet'); pg.wait_for_selector('.payrev-cover')
    pg.locator('.payrev-cover [data-fig="cover:previousCertificates"]').click(button='right'); print('right-click on cover line 7:',pg.inner_text('.payrev-menu-title'),'|',menu())
    pg.click('.payrev-menu button:has-text("move it")'); pg.wait_for_selector('.readsetup .rs-fig',timeout=120000); pg.wait_for_timeout(300)
    print(' reading setup opens on the cover with its tag picked up:',pg.locator('.rs-tabs button.on').inner_text().strip(),'|',[t.strip().replace('\n',' ') for t in pg.locator('.rs-tag.picked').all_inner_texts()],'|',pg.inner_text('.rs-hint'))
    pg.click('.readsetup button:has-text("Cancel")')
    pg.locator('.payrev-cover [data-fig="cover:previousCertificates"]').click(button='right'); pg.click('.payrev-menu button:has-text("Correct this figure")'); pg.fill('.payrev-fix input','171000'); pg.keyboard.press('Enter'); pg.wait_for_selector('.payrev-fix',state='detached'); pg.wait_for_timeout(500)
    print('line 7 corrected:',issues(),'| fixes',be.apps[-1]['review'].get('fixes'))
    # read again: the corrections stand
    pg.click('button:has-text("All")'); pg.wait_for_selector('.pay-apps'); be.apps[-1]['pdf_read']['reader']=1
    pg.reload(); pg.wait_for_selector('.pay-apps'); pg.wait_for_timeout(400); print('list:',pg.locator('.pay-apps tbody tr').nth(0).inner_text().replace('\t',' | ').replace('\n',' '))
    pg.click('button:has-text("Read again")'); pg.wait_for_function("!document.querySelector('.pay-pdf-btn.stale')",timeout=120000); pg.wait_for_timeout(300)
    print('read again: corrections kept',len(be.apps[-1]['review'].get('fixes',{})),'|',pg.locator('.pay-apps tbody tr').nth(0).inner_text().replace('\t',' | ').replace('\n',' '))
    # put one back, then all
    pg.click('.pay-apps tbody tr >> nth=0'); pg.wait_for_selector('.payrev'); pg.click('.payrev-all'); pg.wait_for_selector('.payrev-sheet')
    cell(2,'G').click(button='right'); print('a corrected figure offers:',menu()[-1]); pg.click('.payrev-menu button:has-text("Put back")'); pg.wait_for_timeout(500)
    print(' one put back:',issues()[0],'| fixes left',sorted(be.apps[-1]['review'].get('fixes',{})))
    pg.click('.payrev-setup button:has-text("Put back")'); pg.wait_for_timeout(500); print(' all put back:',issues()[0],'| review',be.apps[-1]['review'])
    # the application's date
    print('date:',pg.inner_text('.payrev-title [data-fig="date"]'))
    pg.locator('.payrev-title [data-fig="date"]').click(button='right'); print(' right-click on the date:',pg.inner_text('.payrev-menu-title'),'|',menu())
    pg.click('.payrev-menu button:has-text("Set the date")'); pg.fill('.payrev-fix input[type=date]','2026-12-02'); pg.click('.payrev-fix .primary-lite'); pg.wait_for_timeout(500)
    a=be.apps[-1]; print(' set:',pg.inner_text('.payrev-title [data-fig="date"]'),'|',a['review'].get('dated'),a['period_to'],a['applied_on'],'| marked:',pg.locator('.payrev-title [data-fig="date"]').get_attribute('title'))
    pg.click('button:has-text("All")'); pg.wait_for_selector('.pay-apps'); a['pdf_read']['reader']=1; pg.reload(); pg.wait_for_selector('.pay-apps'); pg.wait_for_timeout(400)
    pg.click('button:has-text("Read again")'); pg.wait_for_function("!document.querySelector('.pay-pdf-btn.stale')",timeout=120000); pg.wait_for_timeout(300)
    a=be.apps[-1]; print(' read again leaves it:',a['period_to'],'| list:',pg.locator('.pay-apps tbody tr').nth(0).inner_text().replace('\t',' | ').replace('\n',' ')[:40])
    pg.click('.pay-apps tbody tr >> nth=0'); pg.wait_for_selector('.payrev')
    pg.locator('.payrev-title [data-fig="date"]').click(button='right'); pg.click('.payrev-menu button:has-text("Put back the PDF")'); pg.wait_for_timeout(500)
    a=be.apps[-1]; print(' put back:',pg.inner_text('.payrev-title [data-fig="date"]'),'|',a['review'],a['period_to'],a['applied_on'])
    # a finding set aside as intended: listed apart, not counted — here or in the list — and brought back
    n0=issues()[0]; first=pg.locator('.payrev-issues li').first.inner_text().split('\n')[0][:60]
    pg.locator('.payrev-issues li').first.locator('button:has-text("Ignore")').click(); pg.wait_for_timeout(500)
    print('ignore:',n0,'→',issues()[0],'|',pg.inner_text('.payrev-ignored summary'),'| kept:',len(be.apps[-1]['review'].get('ignored',[])),'| it was:',first)
    pg.click('button:has-text("All")'); pg.wait_for_selector('.pay-apps'); pg.wait_for_timeout(300); print(' in the list:',pg.locator('.pay-apps tbody tr').nth(0).inner_text().replace('\t',' | ').replace('\n',' ')[:60])
    pg.click('.pay-apps tbody tr >> nth=0'); pg.wait_for_selector('.payrev'); pg.click('.payrev-ignored summary'); pg.click('.payrev-ignored button:has-text("Bring back")'); pg.wait_for_timeout(500)
    print(' brought back:',issues()[0],'| review',be.apps[-1]['review'])
    # PDFs already in file storage that no application points at: found, read and put back on their applications, nothing uploaded again
    pg.click('button:has-text("All")'); pg.wait_for_selector('.pay-apps')
    kept=[a['pdf_read']['path'] for a in be.apps]; blobs=len(be.blobs)
    for a in be.apps: a['pdf_read']=None
    pg.reload(); pg.wait_for_selector('.pay-apps'); pg.wait_for_timeout(400); print('links lost: PDF column',[pg.locator('.pay-apps tbody tr').nth(i).locator('.pay-pdf-btn').first.get_attribute('class').split()[-1] for i in range(2)])
    pg.click('button:has-text("Look for PDFs already uploaded")'); pg.wait_for_function("document.querySelectorAll('.pay-reading li.done').length===2",timeout=300000); pg.wait_for_timeout(400)
    print(' found and filed:',[t.replace('\n',' | ')[:70] for t in pg.locator('.pay-reading li').all_inner_texts()])
    print(' back on their applications:',sorted((a['number'],a['pdf_read']['path'] in kept,len(a['pdf_read']['sheet'])) for a in be.apps),'| stored files',blobs,'→',len(be.blobs))
    pg.click('button:has-text("Look for PDFs already uploaded")'); pg.wait_for_timeout(1500); print(' looked again:',[t.replace('\n',' | ')[:110] for t in pg.locator('.pay-reading li').all_inner_texts()][-1:])
    pg.click('button:has-text("Read every PDF again")'); pg.wait_for_function("!document.querySelector('.pay-again button[disabled]')",timeout=300000); print(' every PDF read again:',[a['pdf_read']['read_at'][:10] for a in be.apps])
    print('page errors:',errs); b.close()
