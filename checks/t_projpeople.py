from common import *
# Anyone on a project can add people to it from the Overview; no one can take them off there.
U2='11111111-1111-4111-8111-111111111112'
people=[{'user_id':UID,'email':'tester@example.com','full_name':'Test Architect','role':'architect','last_seen':'2026-11-19T00:00:00Z'},
        {'user_id':U2,'email':'lauren@example.com','full_name':None,'role':'consultant','last_seen':None}]
firm=[{'user_id':UID,'email':'tester@example.com','full_name':'Test Architect'},
      {'user_id':U2,'email':'lauren@example.com','full_name':None},
      {'user_id':'11111111-1111-4111-8111-111111111113','email':'sam@builder.com','full_name':'Sam Builder'}]
invites=[]
for admin in (False, True):
    with sync_playwright() as p:
        b=p.chromium.launch(channel='chrome'); ctx=b.new_context(viewport={'width':1300,'height':950})
        extra={'project_people_on':people,'firm_people_to_pick':firm}
        if not admin: extra['firm_members']=[{'firm_id':FIRM,'role':'member'}]
        install(ctx,extra); signed_in(ctx)
        def inv(route):
            body=json.loads(route.request.post_data); invites.append(body); route.fulfill(status=200,content_type='application/json',body=json.dumps({'user_id':'x','invited':True,'link':'https://stand-in.supabase.co/auth/v1/verify?token=abc&type=invite','projects':1}))
        ctx.route(re.compile(r'.*/functions/v1/invite-user.*'),inv)
        pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.click(f'text={FIX["projects"][0]["name"]}'); pg.wait_for_timeout(500)
        pg.goto(BASE+'#/project'); pg.wait_for_selector('.ov-people li')
        print('admin' if admin else 'member', 'sees:',pg.evaluate("[...document.querySelectorAll('.ov-people li')].map(l=>l.innerText.replace(/\\s+/g,' '))"))
        print('  remove buttons:',pg.locator('.ov-people button:has-text("Remove"), .ov-people button:has-text("off")').count(),'| settings note:',pg.locator('.ov-people a[href*="settings"]').count())
        pg.click('.ov-people button:has-text("Add someone")'); pg.wait_for_selector('.ov-people-pick option:has-text("Sam Builder")',state='attached')
        print('  choices:',pg.evaluate("[...document.querySelectorAll('.ov-people-pick option')].map(o=>o.textContent)"),'| email box:',pg.locator('.ov-people input[type=email]').count())
        pg.select_option('.ov-people-pick',label='Sam Builder — sam@builder.com'); pg.select_option('.ov-people select[aria-label*=part]','contractor'); pg.click('.ov-people button:has-text("Add to this project")'); pg.wait_for_selector('.ov-people .ok-text')
        print('  sent:',{k:invites[-1][k] for k in ('email','role','project_ids')},'| says:',pg.inner_text('.ov-people .ok-text')[:60],'| mail shown:',pg.locator('.ov-people .access-mail').count())
        pg.locator('.ov-people').screenshot(path=f'projpeople_{"admin" if admin else "member"}.png'); print('  errors:',errs); b.close()
