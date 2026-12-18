"""Weather with its temperature (Jacob, 12/18: "I still don't see a temperature"): a page from earlier this week whose
weather has no temperature goes back for it and keeps its own words; the report made from it shows it too; a page past
the weather service's six days is left as it is; a past visit is looked up at the project, not where the phone is."""
exec(open('t_closing.py').read().split("with sync_playwright() as p:")[0])
import datetime
two_days=(datetime.date.today()-datetime.timedelta(days=2)).isoformat()
visit['visited_on']=two_days; visit['visited_at']='14:00:00'; visit['weather']='Mostly Cloudy'
extra['projects']=[{'id':PROJ,'firm_id':FIRM,'number':'2401','name':'Stand-in Office','owner_name':'Owner','contractor_name':'Builder','address':None,'status':'active','storage':'r2','created_at':'2026-01-01T00:00:00Z','latitude':35.3,'longitude':-94.5}]
sent=[]; asked=[]
def patch(r): row=json.loads(r.post_data); sent.append(row); visit.update(row); return [visit]
extra['site_visits']=lambda r:[visit]; extra['PATCH:site_visits']=patch
def wx(route):
    u=route.request.url
    if '/points/' in u: asked.append(u.split('/points/')[1]); body={'properties':{'observationStations':'https://api.weather.gov/gridpoints/TSA/1,1/stations'}}
    elif u.endswith('/stations'): body={'features':[{'properties':{'stationIdentifier':'KFSM'}}]}
    else:
        at=f'{two_days}T20:00:00+00:00'
        # The nearest reading has the sky only; one 20 minutes off has the temperature.
        body={'features':[{'properties':{'timestamp':at,'textDescription':'Mostly Cloudy','temperature':{'value':None}}},
                          {'properties':{'timestamp':f'{two_days}T19:40:00+00:00','textDescription':'','temperature':{'value':7.2}}}]}
    route.fulfill(status=200,content_type='application/json',body=json.dumps(body))
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); ctx=b.new_context(viewport={'width':1440,'height':1000},accept_downloads=True,geolocation={'latitude':34.75,'longitude':-92.27},permissions=['geolocation']); install(ctx,extra); signed_in(ctx)
    ctx.route(re.compile(r'https://api\.weather\.gov/.*'),wx)
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.click('td.p-name'); pg.wait_for_timeout(300)
    pg.goto(BASE+'#/field-notes/reports'); pg.wait_for_selector('.nb-toc button'); pg.click('.nb-toc li > button'); pg.wait_for_selector('.nb-page'); pg.wait_for_timeout(2500)
    w=[x['weather'] for x in sent if 'weather' in x]
    print('page went back for the temperature:', w, '| asked at the project (35.3,-94.5), not the phone (34.75,-92.27):', asked[:1])
    pg.click('button:has-text("Make the field report")'); pg.wait_for_selector('.ir-obs'); pg.wait_for_timeout(2500)
    import fitz
    ctx2=None
    with pg.expect_download(timeout=40000) as d: pg.click('button:has-text("Issue & download")')
    t=' '.join(' '.join(p_.get_text().split()) for p_ in fitz.open(d.value.path()))
    m=re.search(r'WEATHER:\s*(.{0,30})',t); print('report prints:', m and m.group(1))
    print('errors:', errs); b.close()
# A page past the six days is left alone.
visit['visited_on']=(datetime.date.today()-datetime.timedelta(days=9)).isoformat(); visit['weather']='Mostly Cloudy'; sent.clear(); asked.clear()
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); ctx=b.new_context(viewport={'width':1440,'height':1000}); install(ctx,extra); signed_in(ctx)
    ctx.route(re.compile(r'https://api\.weather\.gov/.*'),wx)
    pg=ctx.new_page(); pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.click('td.p-name'); pg.wait_for_timeout(300)
    pg.goto(BASE+'#/field-notes/reports'); pg.wait_for_selector('.nb-toc button'); pg.click('.nb-toc li > button'); pg.wait_for_selector('.nb-page'); pg.wait_for_timeout(2000)
    print('nine days old: left alone:', not [x for x in sent if 'weather' in x] and not asked); b.close()
