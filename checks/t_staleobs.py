"""Saving an observation (12/1): only what was changed in the window goes, and photos are added to / taken from
the observation as it is now — a window opened before photos were added can no longer drop them."""
from common import *
import io
from PIL import Image
im=Image.new('RGB',(800,600),'#3f5a48'); b_=io.BytesIO(); im.save(b_,'JPEG'); JPG=b_.getvalue(); open('/tmp/s1.jpg','wb').write(JPG)
day=time.strftime('%Y-%m-%d')
A='r2:p/A.jpg'; B='r2:p/B-added-elsewhere.jpg'
O={'id':'00000000-0000-4000-8000-000000000001','project_id':PROJ,'set_id':None,'number':1,'ref':1,'type_id':None,'sheet_id':None,'revision_id':None,'region':None,'title':'New ramps being poured ASAP','detail':None,'status':'open','trade':None,'area':None,'observed_on':day,'due_on':None,'photos':[A],'created_by':UID,'created_at':f'{day}T12:00:00Z','updated_at':f'{day}T12:00:00Z','visit_id':None,'also_on':[],'on_punch':False,'room':'Marina boat ramp','tags':[]}
state={'o':dict(O)}; patches=[]
def get(r): return [state['o']]
def patch(r): p_=json.loads(r.post_data); patches.append(p_); state['o'].update(p_); return []
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); ctx=b.new_context(viewport={'width':1366,'height':900}); install(ctx,{'observations':get,'PATCH:observations':patch,'observation_types':[],'observation_tags':[],'site_visits':[],'note_pads':[],'pad_marks':[],'project_people':[]}); signed_in(ctx)
    ctx.route(re.compile(r'.*/functions/v1/files.*'), lambda r: r.fulfill(status=200,content_type='application/json',body=json.dumps({'url':'https://stand-in.supabase.co/blob/x.jpg','key':'k','configured':True})))
    ctx.route(re.compile(r'.*/blob/.*'), lambda r: r.fulfill(status=200,content_type='image/jpeg',body=JPG) if r.request.method=='GET' else r.fulfill(status=200,body=''))
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.locator('td.p-name, .p-card').first.click(); pg.wait_for_timeout(400)
    pg.goto(BASE+'#/field-notes/observations'); pg.wait_for_selector('.obs-title'); pg.click('.obs-title:text-is("New ramps being poured ASAP")'); pg.wait_for_selector('.obs-quads')
    # Meanwhile, elsewhere, a photo is added to it.
    state['o']['photos']=[A,B]
    pg.locator('.obs-quad-photos input[type=file]:not([capture])').first.set_input_files('/tmp/s1.jpg'); pg.wait_for_timeout(1500)
    pg.fill('.obs-title-box','New ramps being poured ASAP - east'); pg.click('.obs-form .actions .primary'); pg.wait_for_timeout(1500)
    last=patches[-1] if patches else {}
    print('sent:',sorted(last.keys()),'| photos now:',[x.split('/')[-1][:24] for x in state['o']['photos']])
    print('the one added elsewhere kept:',B in state['o']['photos'],'| new one added:',len(state['o']['photos'])==3)
    print('errors:',errs); b.close()
