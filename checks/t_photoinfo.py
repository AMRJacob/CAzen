"""Photos (12/1): hover any photo to see when it was taken and by whom. A photo added now records the camera's
time (EXIF) and who added it; one from before shows when it was kept, from its file name."""
from common import *
import io
from PIL import Image
im=Image.new('RGB',(1200,900),'#6b7f6a'); ex=Image.Exif(); ex[0x8769]={0x9003:'2026:11:28 09:41:12'}
b_=io.BytesIO(); im.save(b_,'JPEG',exif=ex.tobytes()); open('/tmp/exif.jpg','wb').write(b_.getvalue())
plain=io.BytesIO(); im.save(plain,'JPEG'); JPG=plain.getvalue()
V='eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1'; day=time.strftime('%Y-%m-%d')
OLD='r2:%s/CAzen/09 Field Reports/Photos/Roof drain 20261120-143005 k2x.jpg'%PROJ
KNOWN='r2:%s/CAzen/09 Field Reports/Photos/Parapet 20261121-101500 a1b.jpg'%PROJ
visit={'id':V,'project_id':PROJ,'kind':'visit','visited_on':day,'visited_at':'10:00:00','title':'Walk','weather':None,'location':None,'notes':'','names':None,'photos':[OLD,KNOWN],'photo_labels':{},'cover_photo':None,'pad_id':None,'issued_id':None,'widgets':{},'created_at':f'{day}T12:00:00Z'}
INFO=[{'path':KNOWN,'taken_at':'2026-11-21T16:15:00Z','kept_at':'2026-11-21T16:15:30Z','by_name':'Lauren Example'}]
puts=[]
def info(r):
    m=re.search(r'path=eq\.([^&]+)',r.url)
    from urllib.parse import unquote_plus as unquote
    p_=unquote(m.group(1)) if m else None
    return [x for x in INFO if x['path']==p_] if p_ else INFO[:1]
def post_info(r): puts.append(json.loads(r.post_data)); return []
extra={'site_visits':[visit],'observations':[],'observation_types':[],'note_pads':[],'pad_marks':[],'project_people':[],'photo_info':info,'POST:photo_info':post_info}
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); ctx=b.new_context(viewport={'width':1440,'height':1000}); install(ctx,extra); signed_in(ctx)
    ctx.route(re.compile(r'.*/functions/v1/files.*'), lambda r: r.fulfill(status=200,content_type='application/json',body=json.dumps({'url':'https://stand-in.supabase.co/blob/a.jpg','key':'k','configured':True})))
    ctx.route(re.compile(r'.*/blob/.*'), lambda r: r.fulfill(status=200,content_type='image/jpeg',body=JPG))
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('text=Stand-in Office'); pg.click('td.p-name'); pg.wait_for_timeout(300)
    pg.goto(BASE+'#/field-notes/reports'); pg.wait_for_selector('.nb-toc button'); pg.click('.nb-toc li > button'); pg.wait_for_selector('.nb-page'); pg.wait_for_timeout(1500)
    def hover(path):
        pg.mouse.move(5,5); pg.wait_for_timeout(200)
        pg.locator(f'img[data-photo="{path}"]').first.hover(); pg.wait_for_timeout(1200)
        return pg.locator('.photo-hover').inner_text() if pg.locator('.photo-hover').count() else None
    print('photos marked:',pg.locator('img[data-photo]').count())
    print('hover a recorded photo:',hover(KNOWN))
    print('hover one from before:',hover(OLD))
    pg.set_input_files('input[type=file][capture]','/tmp/exif.jpg'); pg.wait_for_timeout(2500)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    print('recorded for the new photo:',[{k:x.get(k) for k in ('taken_at','by_name')} for x in puts])
    print('errors:',errs); b.close()
