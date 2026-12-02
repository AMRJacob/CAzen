"""Devil's Den, 12/02: items made offline, sent when the phone found Wi-Fi with a sign-in that had lapsed. The database answered
401 / 42501 to each; the queue took that for a refusal, dropped them, and the next refresh took them off the phone.
Now: with the sign-in lapsed the queue is held whole and the person is asked to sign in again; once signed in they go.
A real refusal (signed in, 403 / 42501) is set aside on the phone — the items stay — with Try again."""
from common import *
import copy
from urllib.parse import unquote
O=lambda i: {'id':'0b5e0000-0000-4000-8000-00000000000%d'%i,'project_id':PROJ,'set_id':None,'number':None,'type_id':None,'sheet_id':None,'revision_id':None,'region':None,
  'title':'Punch item %d'%i,'detail':'','status':'open','trade':'Drywall','area':None,'observed_on':'2026-12-02','due_on':None,'photos':[],'created_by':UID,'created_at':'2026-12-02T16:0%d:00Z'%i,'updated_at':'2026-12-02T16:0%d:00Z'%i}
seed="""(async()=>{const rows=%s;const db=await new Promise((res,rej)=>{const r=indexedDB.open('cazen');r.onsuccess=()=>res(r.result);r.onerror=rej});
 const tx=db.transaction(['outbox','observations'],'readwrite');
 rows.forEach((o,i)=>{tx.objectStore('observations').put(o);tx.objectStore('outbox').put({id:'q'+i,project_id:o.project_id,at:Date.now()+i,tries:0,job:{kind:'observation.add',row:o}})});
 await new Promise(r=>tx.oncomplete=r); return 'seeded'})()"""%json.dumps([O(1),O(2)])
count="""(async()=>{const db=await new Promise((res)=>{const r=indexedDB.open('cazen');r.onsuccess=()=>res(r.result)});
 const n=s=>new Promise(r=>{const q=db.transaction(s).objectStore(s).count();q.onsuccess=()=>r(q.result)});
 const m=await new Promise(r=>{const q=db.transaction('meta').objectStore('meta').get('outbox.setAside');q.onsuccess=()=>r(q.result)});
 return {queued:await n('outbox'), on_phone:await n('observations'), set_aside:(m&&m.list||[]).length}})()"""
def run(case):
    st={'server':[],'auth_ok':case!='lapsed','post':401 if case=='lapsed' else 403}
    def obs(r):
        if r.request.method=='POST':
            if st['post']!=201: return r.fulfill(status=st['post'],content_type='application/json',body=json.dumps({'code':'42501','message':'new row violates row-level security policy for table "observations"'}))
            st['server']+= json.loads(r.request.post_data) if r.request.post_data.startswith('[') else [json.loads(r.request.post_data)]
            return r.fulfill(status=201,content_type='application/json',body='[]')
        if r.request.method=='GET': return r.fulfill(status=200,content_type='application/json',body=json.dumps(st['server']))
        r.fulfill(status=200,content_type='application/json',body='[]')
    def token(r):
        if st['auth_ok']:
            s=dict(SESSION,expires_at=int(time.time())+3600); return r.fulfill(status=200,content_type='application/json',body=json.dumps(s))
        r.fulfill(status=400,content_type='application/json',body=json.dumps({'error':'invalid_grant','error_description':'Refresh Token Not Found'}))
    with sync_playwright() as p:
        b=p.chromium.launch(channel='chrome'); ctx=b.new_context(**PHONE); install(ctx,{}); 
        lapsed=dict(SESSION,expires_at=int(time.time())-600) if case=='lapsed' else SESSION
        ctx.add_init_script("try{if(!localStorage.getItem('sb-stand-in-auth-token'))localStorage.setItem('sb-stand-in-auth-token',%s)}catch(e){}"%json.dumps(json.dumps(lapsed)))
        ctx.add_init_script("localStorage.setItem('cazen.currentProject','%s')"%PROJ)
        ctx.route(re.compile(r'.*/rest/v1/observations.*'),obs); ctx.route(re.compile(r'.*/rpc/number_observation.*'),lambda r: r.fulfill(status=200,content_type='application/json',body='null'))
        ctx.route(re.compile(r'.*/auth/v1/token.*'),token)
        pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        pg.goto(BASE); pg.wait_for_timeout(1500); print(f'[{case}]',pg.evaluate(seed))
        pg.reload(); pg.wait_for_timeout(5000)
        print('   after the phone tries to send:',pg.evaluate(count),'| on server:',len(st['server']))
        pg.goto(BASE+'#/observations'); pg.wait_for_timeout(3000)
        print('   after a refresh from the server:',pg.evaluate(count),'| notice:',' '.join(pg.locator('.offline-notice').all_inner_texts()).replace(chr(10),' ')[:200] or '(sign-in screen)' if True else '')
        # the person signs in again / the problem is fixed
        st['auth_ok']=True; st['post']=201
        if case=='refused':
            pg.click('.offline-notice button:has-text("Try again")'); pg.wait_for_timeout(3000)
        else:
            pg.evaluate("localStorage.setItem('sb-stand-in-auth-token',%s)"%json.dumps(json.dumps(SESSION))); pg.reload(); pg.wait_for_timeout(5000)
        print('   once signed in / tried again:',pg.evaluate(count),'| on server:',[o['title'] for o in st['server']])
        print('   errors:',errs[:2]); b.close()
import time
run('lapsed'); run('refused')
