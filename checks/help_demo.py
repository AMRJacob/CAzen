"""A made-up project for the user manual's screenshots: a few drawings, a manual section, a pay
application, a schedule, notebook pages and observations. Everything here is invented; nothing
is read from or written to the real database. Used by help_shots.py."""
import json, re, time
from common import *

DAY = time.strftime('%Y-%m-%d')
I1 = '66666666-6666-4666-8666-666666666661'; I2 = '66666666-6666-4666-8666-666666666662'

SHEETS = [('A-101', 'FIRST FLOOR PLAN', 'A'), ('A-102', 'SECOND FLOOR PLAN', 'A'),
          ('A-201', 'EXTERIOR ELEVATIONS', 'A'), ('A-501', 'WALL SECTIONS', 'A'), ('S-101', 'FOUNDATION PLAN', 'S'),
          ('M-101', 'MECHANICAL PLAN', 'M'), ('E-101', 'LIGHTING PLAN', 'E')]
def sid(i): return '44444444-4444-4444-8444-4444444444%02d' % i
def rid(i, r=0): return '55555555-5555-4555-8555-5555555555%d%d' % (r, i)
sheets, revs, current = [], [], []
for i, (num, title, disc) in enumerate(SHEETS):
    path = 'r2:' + PROJ + '/drawings/' + num + '.pdf'
    sheets.append({'id': sid(i), 'project_id': PROJ, 'number': num, 'title': title, 'discipline': disc, 'filed_under': None, 'is_void': False, 'scale': None})
    revised = num in ('A-101', 'A-201')
    revs.append({'id': rid(i), 'sheet_id': sid(i), 'issuance_id': I1, 'revision_index': 0, 'revision_label': 'Bid Set', 'file_path': path, 'bytes': 180000, 'title_at_rev': title, 'created_at': '2026-09-01T00:00:00Z', 'sheet_date': '2026-08-28', 'issuances': {'kind': 'bid_set', 'number': '1', 'issued_on': '2026-09-01'}})
    if revised:
        revs.append({'id': rid(i, 1), 'sheet_id': sid(i), 'issuance_id': I2, 'revision_index': 1, 'revision_label': 'ASI-003', 'file_path': path, 'bytes': 180000, 'title_at_rev': title, 'created_at': '2026-11-12T00:00:00Z', 'sheet_date': '2026-11-12', 'issuances': {'kind': 'asi', 'number': '3', 'issued_on': '2026-11-12'}})
    current.append({'sheet_id': sid(i), 'project_id': PROJ, 'number': num, 'title': title, 'discipline': disc, 'filed_under': None, 'is_void': False,
                    'revision_id': rid(i, 1 if revised else 0), 'revision_index': 1 if revised else 0, 'revision_label': 'ASI-003' if revised else 'Bid Set', 'file_path': path,
                    'issuance_kind': 'asi' if revised else 'bid_set', 'issuance_number': '3' if revised else '1', 'issued_on': '2026-11-12' if revised else '2026-09-01', 'revision_count': 2 if revised else 1})

V = 'cccccccc-cccc-4ccc-8ccc-cccccccccc01'; M = 'cccccccc-cccc-4ccc-8ccc-cccccccccc02'; P = 'cccccccc-cccc-4ccc-8ccc-cccccccccc03'
def page(id, kind, day, title, notes=None, names=None, weather=None):
    return {'id': id, 'project_id': PROJ, 'kind': kind, 'visited_on': day, 'visited_at': '10:00:00', 'title': title, 'weather': weather,
            'location': 'Job site', 'notes': notes, 'names': names, 'photos': [], 'photo_labels': {}, 'cover_photo': None, 'pad_id': None,
            'issued_id': None, 'widgets': {}, 'created_at': day + 'T16:00:00Z'}
VISITS = [
    page(V, 'visit', DAY, 'Weekly site visit', '1. Site / Parking\n  a. Curb and gutter poured at north drive\n2. Structure\n  a. Second floor deck complete\n3. Envelope\n  a. Air barrier going on at the east wall\n4. Interior\n  a. Framing started on level 1', 'Pat Builder | Builder Co. |\nTest Architect | Stand-in Architects |', 'Clear, 54°F'),
    page(M, 'meeting', DAY, 'OAC meeting #7', '1. Schedule\n  a. Dry-in held for Dec 15\n2. Submittals\n  a. Storefront shop drawings due back Friday', 'Pat Builder | Builder Co. |\nOwner Rep | Owner |'),
    page(P, 'punch', DAY, 'Level 1 punch walk'),
]
def ob(n, title, trade=None, status='open', visit=V, room=None):
    c = DAY + 'T15:%02d:00Z' % n
    return {'id': '00000000-0000-4000-8000-0000000000%02d' % n, 'project_id': PROJ, 'set_id': None, 'number': n, 'ref': n, 'type_id': None,
            'sheet_id': None, 'revision_id': None, 'region': None, 'title': title, 'detail': None, 'status': status, 'trade': trade, 'area': None,
            'observed_on': DAY, 'due_on': None, 'photos': [], 'created_by': UID, 'created_at': c, 'updated_at': c, 'visit_id': visit,
            'also_on': [], 'on_punch': False, 'room': room, 'tags': []}
OBS = [ob(1, 'Sealant missing at storefront', 'Glazing'), ob(2, 'Roof drain strainers missing', 'Roofing'),
       ob(3, 'Paint touch-up at door frame', 'Paint', visit=P, room='Room 104'), ob(4, 'Base missing', 'Flooring', visit=P, room='Room 110'),
       ob(5, 'Door closer adjust', 'Doors / Hardware', visit=P, room='Room 112')]

# Contract, pay applications, schedule and issued documents (taken from t_overview.py).
C='99999999-9999-4999-8999-999999999901'; A1='99999999-9999-4999-8999-99999999a001'; A2='99999999-9999-4999-8999-99999999a002'; L1='99999999-9999-4999-8999-99999999b001'; L2='99999999-9999-4999-8999-99999999b002'; T1='77777777-7777-4777-8777-777777777771'
def O(i,title,day,status='open'): return {'id':'dddddddd-dddd-4ddd-8ddd-ddddddddddd%d'%i,'project_id':PROJ,'type_id':T1,'number':i,'title':title,'detail':None,'status':status,'area':None,'trade':None,'observed_on':day,'photos':[],'sheet_id':None,'revision_id':None,'region':None,'created_by':UID,'created_at':day+'T15:00:00Z','updated_at':day+'T15:00:00Z'}
def F(i,kind,num,title,at,values=None): return {'id':'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee%d'%i,'project_id':PROJ,'kind':kind,'number':num,'title':title,'values':values or {},'file_path':None,'issuance_id':None,'issued_by':UID,'issued_at':at}
ex={
 'pay_contracts':lambda r: {'id':C,'project_id':PROJ,'form':'g702','original_sum':1000000,'retainage_work':0.1,'retainage_stored':0.1,'name':'General','contractor':'Builder','created_at':'2026-01-01T00:00:00Z'} if 'pgrst.object' in (r.headers.get('accept') or '') else [{'id':C,'project_id':PROJ,'form':'g702','original_sum':1000000,'retainage_work':0.1,'retainage_stored':0.1,'name':'General','contractor':'Builder','created_at':'2026-01-01T00:00:00Z'}],
 'sov_lines':[{'id':L1,'contract_id':C,'sort':1,'code':'1','description':'Sitework','scheduled_value':400000,'retainage_rate':None,'change_order_id':None,'is_title':False},{'id':L2,'contract_id':C,'sort':2,'code':'2','description':'Building','scheduled_value':600000,'retainage_rate':None,'change_order_id':None,'is_title':False}],
 'retainage_steps':[],
 'pay_apps':[{'id':A1,'contract_id':C,'number':1,'period_to':'2026-09-30','applied_on':'2026-10-02','retainage_work':None,'retainage_stored':None,'status':'certified','certified_sum':None},{'id':A2,'contract_id':C,'number':2,'period_to':'2026-10-31','applied_on':'2026-11-02','retainage_work':None,'retainage_stored':None,'status':'draft','certified_sum':None}],
 'pay_app_lines':[{'pay_app_id':A1,'sov_line_id':L1,'this_period':200000,'stored':0},{'pay_app_id':A2,'sov_line_id':L1,'this_period':100000,'stored':0},{'pay_app_id':A2,'sov_line_id':L2,'this_period':150000,'stored':0}],
 'observations':[O(1,'Oldest',  '2026-10-01','closed'),O(2,'Sealant missing at storefront','2026-11-10'),O(3,'Drywall needs repair','2026-11-15'),O(4,'Roof drain strainers missing','2026-11-18')],
 'observation_types':[{'id':T1,'firm_id':FIRM,'code':'W','name':'Work','position':0,'on_punch_list':False}],
 'issued_forms':[F(1,'asi','ASI-003','Door hardware revisions','2026-11-12T15:00:00Z'),F(2,'asi','ASI-002','Earlier ASI','2026-10-12T15:00:00Z'),F(3,'pr','PR-004','Added bollards','2026-11-05T15:00:00Z',{'pr.price':'12500'}),F(4,'change_order','CO-001','Sitework changes','2026-10-20T15:00:00Z',{'chg.cost':'8400'}),F(5,'field_report','FR-007','Site visit','2026-11-18T15:00:00Z')],
 'schedule_activities':[dict(id='5555555%d-5555-4555-8555-555555555555'%i,project_id=PROJ,contract_id=None,name=n,is_heading=h,starts_on=a,ends_on=e,percent=0,sort=i*10,level=l,ref=None,color=None) for i,(n,h,a,e,l) in enumerate([('Job',True,'2026-06-01','2027-03-09',0),('Tracking Milestones',True,'2026-06-01','2027-03-09',1),('Building Dried In',False,'2026-10-15','2026-10-15',2),('Building Complete',False,'2027-03-09','2027-03-09',2),('Interior',True,'2026-11-01','2027-03-08',1),('Hang Drywall',False,'2026-11-01','2026-12-10',2),('Inspection, above ceiling',False,'2026-12-01','2026-12-02',2),('Clean & Punch',False,'2027-02-23','2027-03-08',2)])],'schedule_activity_lines':[],
 'issued_form_links':[],'site_visits':[],'project_people':[],
}
ex.update({
    'sheets': sheets, 'sheet_revisions': revs, 'current_sheets': current, 'sheet_markups': [], 'sheet_links': [], 'sheet_text': [],
    'issuances': [
        {'id': I2, 'project_id': PROJ, 'kind': 'asi', 'number': '3', 'title': 'ASI-003', 'issued_on': '2026-11-12', 'created_at': '2026-11-12T15:00:00Z',
         'sheet_revisions': [{'revision_label': 'ASI-003', 'sheets': {'number': n}} for n in ('A-101', 'A-201')],
         'issued_forms': [{'kind': 'asi', 'number': 'ASI-003', 'title': 'Door hardware revisions', 'values': {}}], 'spec_revisions': [{'count': 0}]},
        {'id': I1, 'project_id': PROJ, 'kind': 'bid_set', 'number': '1', 'title': 'Bid Set', 'issued_on': '2026-09-01', 'created_at': '2026-09-01T15:00:00Z',
         'sheet_revisions': [{'revision_label': 'Bid Set', 'sheets': {'number': n}} for n, _, _ in SHEETS],
         'issued_forms': [], 'spec_revisions': [{'count': 0}]}],
    'site_visits': lambda r: [v for v in VISITS if ('kind=eq.' + v['kind']) in r.url] if 'kind=eq.' in r.url else VISITS,
    'observations': OBS, 'observation_types': [], 'observation_tags': [], 'note_pads': [], 'pad_marks': [],
    'project_people': [], 'project_people_on': [{'user_id': UID, 'full_name': 'Test Architect', 'email': 't@x'}],
    'issued_form_links': [], 'notebook_layouts': [],
})
ex['projects'] = [dict(FIX['projects'][0], name='Riverside Library', number='2412', owner_name='City of Riverside', contractor_name='Builder Co.')]

HERE = __file__.rsplit('/', 1)[0]
def sheet_pdf(num):
    import os
    f = HERE + '/demo_%s.pdf' % num
    if not os.path.exists(f):
        import make_demo_sheets
        for n, t, _ in SHEETS: make_demo_sheets.make(n, t)
    return open(f, 'rb').read()
def files(route):
    body = route.request.post_data or ''
    m = re.search(r'drawings/([A-Z]+-\d+)\.pdf', body)
    num = m.group(1) if m else 'A-101'
    route.fulfill(status=200, content_type='application/json', body=json.dumps({'url': 'https://stand-in.supabase.co/blob/demo/' + num + '.pdf', 'configured': True}))
def install_demo(ctx):
    install(ctx, ex)
    signed_in(ctx)
    ctx.route(re.compile(r'.*/functions/v1/files.*'), files)
    ctx.route(re.compile(r'.*/blob/demo/.*'), lambda r: r.fulfill(status=200, content_type='application/pdf', body=sheet_pdf(re.search(r'demo/(.+)\.pdf', r.request.url).group(1))))
    # Nothing a tour or a screenshot does is meant to be saved; writes are answered and dropped.
    ctx.route(re.compile(r'.*/rest/v1/.*'), lambda r: r.fulfill(status=204, body='') if r.request.method in ('PATCH', 'DELETE') else r.fallback())

def open_demo(pg):
    """Signed in, the demo project chosen, sitting on its Overview."""
    pg.goto(BASE); pg.wait_for_selector('text=Riverside Library')
    pg.locator('td.p-name, .p-card').first.click(); pg.wait_for_selector('.overview'); pg.wait_for_timeout(500)
