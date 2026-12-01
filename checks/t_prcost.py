"""PR cost: click the cell, paste "$12,345.00", click away → saved and shown. When the database refuses the update (no
update rule), the page says so instead of the value silently disappearing."""
from common import *
from urllib.parse import unquote
def run(allowed):
    st={'f':{'id':'e0000001-0000-4000-8000-000000000000','project_id':PROJ,'kind':'pr','number':'PR #01','title':'Canopy','values':{},'file_path':None,'issuance_id':None,'issued_by':UID,'issued_at':'2026-04-22T17:00:00Z'},'patches':[]}
    def patch(r):
        body=json.loads(r.post_data); st['patches'].append(body)
        if not allowed: return []
        st['f'].update(body); return [{'id':st['f']['id']}]
    extra={'issued_forms':lambda r:[st['f']],'issued_form_links':[],'PATCH:issued_forms':patch}
    with sync_playwright() as p:
        b=p.chromium.launch(channel='chrome'); ctx=b.new_context(viewport={'width':1440,'height':900}); ctx.grant_permissions(['clipboard-read','clipboard-write'],origin=BASE.rstrip('/')); install(ctx,extra); signed_in(ctx)
        pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.click('td.p-name'); pg.wait_for_timeout(300); pg.goto(BASE+'#/ca-logs'); pg.wait_for_selector('td.pr-cost')
        pg.evaluate("navigator.clipboard.writeText('$12,345.00')")
        pg.click('td.pr-cost'); pg.wait_for_timeout(150); pg.keyboard.press('Control+v'); pg.wait_for_timeout(150)
        typed=pg.input_value('td.pr-cost input')
        pg.click('h1'); pg.wait_for_timeout(1200)
        err=pg.locator('.error, .notice.err, [role=alert]').all_inner_texts()
        out=f"[{'update allowed' if allowed else 'update refused (as live today)'}]"
        # Edit → change the subject → Save
        pg.locator('tr:has(td.reg-num:text-is("PR #01"))').click(button='right'); pg.click('.pick-menu button:has-text("Edit")')
        pg.fill('tr.reg-edit input[aria-label="Subject"]','Canopy lighting revised'); pg.click('tr.reg-edit button:has-text("Save")'); pg.wait_for_timeout(1000)
        print(out,'Edit → Save: edit row still open:',pg.locator('tr.reg-edit').count()==1,'| message in the row:',pg.locator('tr.reg-edit .edit-error').all_inner_texts(),'| subject now:',[t for t in pg.locator('td.col-title').all_inner_texts()][:1])
        if pg.locator('tr.reg-edit').count(): pg.click('tr.reg-edit button:has-text("Cancel")')
        print(f"[{'update allowed' if allowed else 'update refused (as live today)'}] in the box after paste: {typed!r} | sent: {st['patches'][-1]['values'] if st['patches'] else None} | cell now: {pg.inner_text('td.pr-cost')!r} | message: {[e for e in err if e.strip()][:1]} | errors {errs}")
        b.close()
run(False); run(True)
