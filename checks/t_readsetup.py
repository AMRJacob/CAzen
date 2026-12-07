"""Pay applications on a form the reader cannot make out: showing the app where things are.
A contractor's own form (python3 make_oddform.py) is dropped; no sheet is made out, and the setup is
offered. Tags are dragged (and tapped) onto the columns and the cover figures; the reading is done
again as each lands. What was shown is kept with the application, reads the next one unasked, and
is shown again on a later one where the contractor has moved the columns."""
from paystand import *
be=PayBackend(contract=False)
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':1440,'height':900}); be.install(ctx)
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.click('td.p-name'); pg.wait_for_selector('.overview'); pg.goto(BASE+'#/pay'); pg.wait_for_selector('.pay-drop')
    mid=lambda loc: (lambda r: (r['x']+r['width']/2, r['y']+r['height']/2))(loc.bounding_box())
    def drag(tag, target):
        x,y=mid(pg.locator('.rs-tag:not(.rs-ghost)', has_text=tag).first); tx,ty=mid(target)
        pg.mouse.move(x,y); pg.mouse.down(); pg.mouse.move((x+tx)/2,(y+ty)/2,steps=4); pg.mouse.move(tx,ty,steps=4); pg.mouse.up(); pg.wait_for_timeout(120)
    def tap(tag, target):
        pg.locator('.rs-tag:not(.rs-ghost)', has_text=tag).first.click(); pg.wait_for_timeout(60); target.click(); pg.wait_for_timeout(120)
    status=lambda: pg.inner_text('.rs-status').replace('\n',' | ')
    fig=lambda v,k=0: pg.locator('.rs-fig[data-value="%s"]'%v).nth(k)

    # 1 — a form the reader cannot make out
    pg.set_input_files('input[type=file][multiple]',['oddform1.pdf']); pg.wait_for_selector('.pay-reading li.failed',timeout=120000)
    print('dropped:',pg.inner_text('.pay-reading li.failed').replace('\n',' | '),'| filed:',len(be.apps))
    pg.click('button:has-text("Show where its columns are")'); pg.wait_for_selector('.readsetup .rs-band'); pg.wait_for_timeout(300)
    print('setup:',pg.inner_text('.readsetup .certify-bar strong'),'| columns found on the page:',pg.locator('.rs-band').count(),'| tags waiting:',pg.locator('.rs-tray .rs-tag').count(),'|',status())
    print('nothing to keep yet:',pg.locator('.readsetup .primary-lite').is_disabled())
    band=lambda k: pg.locator('.rs-band').nth(k)
    drag('Scheduled value',band(0)); print(' one tag down:',status())
    drag('This period',band(2)); drag('From previous',band(3))
    tap('Completed & stored',band(4)); tap('% complete',band(1))
    print('columns shown:',status())
    print(' tags green:',pg.locator('.rs-band .rs-tag.ok').count(),'of',pg.locator('.rs-band .rs-tag').count(),'| left in the tray (the form has no such column):',[t.strip() for t in pg.locator('.rs-tray .rs-tag').all_inner_texts()])
    # a tag put on the wrong column, and the two swapped back
    drag('This period',band(3)); print(' two swapped — still adds up (previous and this period are a sum either way):',status().split(' | ')[0])
    drag('This period',band(2)); print(' and back:',[t.strip() for t in pg.locator('.rs-band .rs-tag').all_inner_texts()])
    pg.screenshot(path='readsetup_sheet.png')

    # 2 — the cover's figures
    pg.click('.rs-tabs button:has-text("Cover sheet")'); pg.wait_for_selector('.rs-fig'); pg.wait_for_timeout(200)
    print('cover: figures on the page',pg.locator('.rs-fig').count(),'| tags waiting',pg.locator('.rs-tray .rs-tag').count())
    drag('Contract sum to date',fig(600000)); drag('Completed & stored',fig(88000)); tap('Retainage',fig(8800))
    drag('Earned less retainage',fig(79200)); drag('Previous certificates',fig(0))
    drag('Payment due',fig(79200,1))
    print('cover shown:',status())
    print(' tags green:',pg.locator('.rs-fig .rs-tag.ok').count(),'of',pg.locator('.rs-fig .rs-tag').count(),'| cheer:',pg.locator('.rs-cheer').count())
    pg.screenshot(path='readsetup_cover.png')
    pg.click('.readsetup .primary-lite'); pg.wait_for_selector('.payrev',timeout=60000); pg.wait_for_timeout(400)
    a=be.apps[0]; r=a['pdf_read']
    print('kept: application',a['number'],'| rows',len(r['sheet']),'| layout columns',sorted(r['layout']['cols']),'| cover',sorted(r['layout']['cover']),'| stamped',bool(r['layout'].get('at')),r.get('layoutAt')==r['layout'].get('at'))
    print(' row 3:',{k:r['sheet'][2][k] for k in 'CDEFGH'},'| cover',{k:r['g702'].get(k) for k in ('contractSum','completedAndStored','retainageTotal','due')})
    print('review:',pg.inner_text('.payrev-verdict >> nth=0'),'|',pg.inner_text('.payrev-figures').replace('\n',' | ')[:150])
    print(' the setup is not offered when it adds up:',pg.locator('.payrev-setup').count()==0)

    # 3 — the next one is read by it, unasked
    pg.click('.payrev-all, button:has-text("All")'); pg.wait_for_selector('.pay-drop')
    pg.set_input_files('input[type=file][multiple]',['oddform2.pdf']); pg.wait_for_selector('.payrev-title h2:has-text("2")',timeout=120000); pg.wait_for_timeout(400)
    a=be.apps[-1]; r=a['pdf_read']
    print('next one: application',a['number'],'| by the layout:',r.get('byLayout'),'| its own layout:', 'layout' in r,'| rows',len(r['sheet']),'| due',r['g702'].get('due'),'| line 7',r['g702'].get('previousCertificates'))
    print(' review:',pg.inner_text('.payrev-verdict >> nth=0'),'|',[t.replace('\n',' / ')[:110] for t in pg.locator('.payrev-issues li').all_inner_texts()],'| setup offered:',pg.locator('.payrev-setup').count())

    # 4 — the contractor moves the columns: the layout no longer fits, and it is shown again there
    pg.click('button:has-text("All")'); pg.wait_for_selector('.pay-drop')
    pg.set_input_files('input[type=file][multiple]',['oddform3.pdf']); pg.wait_for_selector('.pay-reading li.failed, .payrev-title h2:has-text("3")',timeout=120000); pg.wait_for_timeout(300)
    print('columns moved:',pg.inner_text('.pay-reading li').replace('\n',' | ') if pg.locator('.pay-reading li').count() else 'filed', '| filed:',len(be.apps))
    pg.click('button:has-text("Show where its columns are")'); pg.wait_for_selector('.readsetup .rs-band'); pg.wait_for_timeout(300)
    print(' setup again:',status(),'| on the page:',[t.strip() for t in pg.locator('.rs-band .rs-tag').all_inner_texts()],'| tray:',[t.strip() for t in pg.locator('.rs-tray .rs-tag').all_inner_texts()])
    for name,k in [('Scheduled value',0),('This period',1),('From previous',2),('Completed & stored',3),('% complete',4)]: drag(name,band(k))
    print(' shown again:',status()); pg.screenshot(path='readsetup_again.png')
    pg.click('.readsetup .primary-lite'); pg.wait_for_selector('.payrev-title h2:has-text("3")',timeout=60000); pg.wait_for_timeout(400)
    a=be.apps[-1]; r=a['pdf_read']
    print(' kept on application',a['number'],'| its own columns:',{k:round(v,3) for k,v in sorted(r['layout']['cols'].items())},'| cover carried from the earlier one:',sorted(r['layout'].get('cover',{})),'| due',r['g702'].get('due'))
    print(' review:',pg.inner_text('.payrev-verdict >> nth=0'),'|',[t.replace('\n',' / ')[:110] for t in pg.locator('.payrev-issues li').all_inner_texts()])
    pg.click('button:has-text("All")'); pg.wait_for_selector('.pay-apps'); pg.wait_for_timeout(300)
    print('list:',[t.replace('\t',' | ').replace('\n',' ') for t in pg.locator('.pay-apps tbody tr').all_inner_texts()])
    # a layout shown anew on an earlier application: the ones read by the old one are marked to be read again, and are, by it
    cls=lambda: [pg.locator('.pay-apps tbody tr').nth(i).locator('.pay-pdf-btn').first.get_attribute('class').replace('pay-pdf-btn','').strip() for i in range(3)]
    be.apps[0]['pdf_read']['layout']['at']='2027-01-01T00:00:00.000Z'
    pg.reload(); pg.wait_for_selector('.pay-apps'); pg.wait_for_timeout(500); print('shown anew on application 1 — PDF column (3, 2, 1):',cls())
    pg.click('.pay-pdf-head button'); pg.wait_for_function("!document.querySelector('.pay-pdf-btn.stale')",timeout=240000); pg.wait_for_timeout(300)
    print(' read again by it:',[(a['number'],a['pdf_read'].get('layoutAt','')[:4],a['pdf_read'].get('byLayout'),len(a['pdf_read']['sheet'])) for a in be.apps],'|',cls())
    print('page errors:',errs)

    # 5 — a usual form with something off: the setup is offered in the review, starts from what the reader found, and can be undone
    be2=PayBackend(contract=False); ctx2=b.new_context(viewport={'width':1440,'height':900}); be2.install(ctx2)
    pg=ctx2.new_page(); errs2=[]; pg.on('pageerror',lambda e:errs2.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.click('td.p-name'); pg.wait_for_selector('.overview'); pg.goto(BASE+'#/pay'); pg.wait_for_selector('.pay-drop')
    pg.set_input_files('input[type=file][multiple]',['payapp1.pdf','payapp2.pdf','oddform3.pdf'][:2]); pg.wait_for_function("document.querySelectorAll('.pay-reading li.done').length===2",timeout=300000); pg.wait_for_timeout(300)
    pg.click('.pay-apps tbody tr >> nth=1'); pg.wait_for_selector('.payrev'); print('application 1 adds up — offered:',pg.locator('.payrev-setup').count())
    pg.click('button:has-text("Next pay app")'); pg.wait_for_timeout(300)
    print('application 2:',pg.inner_text('.payrev-verdict >> nth=0'),'| offered:',pg.inner_text('.payrev-setup').replace('\n',' | '))
    pg.click('.payrev-setup button'); pg.wait_for_selector('.readsetup .rs-band',timeout=120000); pg.wait_for_timeout(300)
    print(' opens on what the reader found:',[t.strip().replace('\n','') for t in pg.locator('.rs-band .rs-tag').all_inner_texts()],'|',status(),'| nothing to keep:',pg.locator('.readsetup .primary-lite').is_disabled())
    pg.click('.rs-tabs button:has-text("Cover sheet")'); pg.wait_for_selector('.rs-fig'); pg.wait_for_timeout(200)
    was=be2.apps[-1]['pdf_read']['g702'].get('balanceToFinish')
    drag('Balance to finish',fig(162500)); print(' a cover tag moved to the wrong figure:',[x for x in status().split(' | ') if 'line 9' in x],'| can keep:',not pg.locator('.readsetup .primary-lite').is_disabled())
    pg.click('.readsetup .primary-lite'); pg.wait_for_selector('.readsetup',state='detached',timeout=60000); pg.wait_for_timeout(400)
    r=be2.apps[-1]['pdf_read']; print(' kept:',sorted(r['layout'].get('cover',{})),'| columns left to the reader:', 'cols' not in r['layout'],'| line 9 was',was,'now',r['g702'].get('balanceToFinish'),'| findings',pg.inner_text('.payrev-verdict >> nth=0'))
    pg.click('.payrev-setup button'); pg.wait_for_selector('.readsetup .rs-band',timeout=120000); pg.wait_for_timeout(300)
    pg.click('button:has-text("Leave it to the reader")'); pg.wait_for_selector('.readsetup',state='detached',timeout=120000); pg.wait_for_timeout(400)
    r=be2.apps[-1]['pdf_read']; print(' left to the reader again: layout',{k:v for k,v in r['layout'].items() if k!='at'},'| line 9',r['g702'].get('balanceToFinish'),'| by a layout:',r.get('byLayout'),'|',pg.inner_text('.payrev-verdict >> nth=0'))
    print('page errors:',errs2)

    # 6 — the same form as a scan (a picture, no words of its own): the message says what was found, and the setup has the picture's reading to work on
    be3=PayBackend(contract=False); ctx3=b.new_context(viewport={'width':1440,'height':900}); be3.install(ctx3)
    pg=ctx3.new_page(); errs3=[]; pg.on('pageerror',lambda e:errs3.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.click('td.p-name'); pg.wait_for_selector('.overview'); pg.goto(BASE+'#/pay'); pg.wait_for_selector('.pay-drop')
    pg.set_input_files('input[type=file][multiple]',['oddscan1.pdf']); pg.wait_for_selector('.pay-reading li.failed',timeout=200000)
    print('as a scan:',pg.inner_text('.pay-reading li.failed').replace('\n',' | '))
    pg.click('button:has-text("Show where its columns are")'); pg.wait_for_selector('.readsetup .rs-band',timeout=60000); pg.wait_for_timeout(600)
    print(' setup: columns to drop on',pg.locator('.rs-band').count(),'| tags waiting',pg.locator('.rs-tray .rs-tag').count())
    for name,k in [('Scheduled value',0),('% complete',1),('This period',2),('From previous',3),('Completed & stored',4)]: drag(name,band(k))
    print(' shown:',status())
    pg.click('.readsetup .primary-lite'); pg.wait_for_selector('.payrev',timeout=60000); pg.wait_for_timeout(400)
    a=be3.apps[-1]; print(' filed: application',a['number'],'| rows',len(a['pdf_read']['sheet']),'|',pg.inner_text('.payrev-verdict >> nth=0'),'| page errors:',errs3)
    b.close()
