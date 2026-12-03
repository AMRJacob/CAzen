import json, time, re
from playwright.sync_api import sync_playwright
BASE='http://localhost:4173/'
UID='11111111-1111-4111-8111-111111111111'; FIRM='22222222-2222-4222-8222-222222222222'; PROJ='33333333-3333-4333-8333-333333333333'
SESSION={'access_token':'x.y.z','refresh_token':'r','token_type':'bearer','expires_in':3600,'expires_at':int(time.time())+86400*300,
  'user':{'id':UID,'email':'tester@example.com','aud':'authenticated','role':'authenticated','app_metadata':{},'user_metadata':{'full_name':'Test Architect'},'created_at':'2026-01-01T00:00:00Z'}}
FIX={
 'firms':[{'id':FIRM,'name':'Stand-in Architects','accent_color':'#6b7f6a','address_line1':None,'address_line2':None,'city_state_zip':None,'phone':None,'email':None,'website':None,'license_text':None,'discipline_order':None}],
 'firm_members':[{'firm_id':FIRM,'role':'owner'}],
 'projects':[{'id':PROJ,'firm_id':FIRM,'number':'2401','name':'Stand-in Office','owner_name':'Owner','contractor_name':'Builder','address':None,'status':'active','storage':'r2','created_at':'2026-01-01T00:00:00Z'}],
}
def install(ctx, extra=None, log=None):
    fx=dict(FIX); fx.update(extra or {})
    def handle(route):
        req=route.request; url=req.url
        if log is not None: log.append((req.method,url))
        m=re.search(r'/rest/v1/(rpc/)?([a-z_]+)',url)
        if '/auth/v1/' in url:
            return route.fulfill(status=200,content_type='application/json',body=json.dumps(SESSION if 'token' in url else SESSION['user']))
        if m:
            name=m.group(2)
            if req.method!='GET' and not m.group(1):
                h=fx.get(req.method+':'+name)
                return route.fulfill(status=201,content_type='application/json',body=json.dumps(h(req)) if h else '[]')
            body=fx.get(name, None if m.group(1) else [])
            if callable(body): body=body(req)
            return route.fulfill(status=200,content_type='application/json',body=json.dumps(body))
        return route.fulfill(status=200,content_type='application/json',body='{}')
    ctx.route(re.compile(r'https://stand-in\.supabase\.co/.*'), handle)
def signed_in(ctx):
    ctx.add_init_script("try{if(!localStorage.getItem('sb-stand-in-auth-token'))localStorage.setItem('sb-stand-in-auth-token',%s)}catch(e){}"%json.dumps(json.dumps(SESSION)))
PHONE=dict(viewport={'width':402,'height':874},device_scale_factor=3,is_mobile=True,has_touch=True)
def heading_menu(pg, ctx, heading_sel, item, touch=False):
    """A block's heading menu: right-click it, or by touch hold it; then choose an item."""
    if touch:
        h=pg.locator(heading_sel).first.bounding_box(); x,y=h['x']+h['width']/2,h['y']+h['height']/2
        cdp=ctx.new_cdp_session(pg)
        cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y,'id':1}]}); pg.wait_for_timeout(750)
        cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]}); pg.wait_for_timeout(250)
        pg.locator(f'.nbd-menu button:has-text("{item}")').tap()
    else:
        pg.locator(heading_sel).first.click(button='right'); pg.wait_for_timeout(200)
        pg.click(f'.nbd-menu button:has-text("{item}")')
    pg.wait_for_timeout(400)

def by_hand(pg, number):
    """An application entered by hand, opened on its full sheet: its row on Pay applications, then Edit the figures."""
    if pg.locator('.payrev-top').count(): pg.locator('.payrev-top button.link').first.click(); pg.wait_for_timeout(200)
    if pg.locator('.payrev-top').count(): pg.locator('.payrev-top button.link').first.click(); pg.wait_for_timeout(200)
    pg.locator('.pay-apps tbody tr').filter(has=pg.locator('td:first-child strong', has_text=re.compile('^%s$' % number))).first.click()
    pg.wait_for_selector('.payrev'); pg.locator('.payrev-tools button', has_text=re.compile('Edit the figures|See the full sheet')).click(); pg.wait_for_selector('.pay-702')
