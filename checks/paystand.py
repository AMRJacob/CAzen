"""A stand-in backend that remembers: pay contracts, schedule lines, applications and their lines,
a person's signature, and the files put in storage. For checks that file and certify pay applications."""
import json, re, uuid
from urllib.parse import urlparse, parse_qs, unquote
from common import *

class PayBackend:
    def __init__(self, contract=True, lines=None, apps=None, app_lines=None, migrated=True):
        self.migrated = migrated   # False: the database before migration 0062 (no review column, no signatures table)
        self.C = '99999999-9999-4999-8999-999999999901'
        self.contracts = [dict(id=self.C, project_id=PROJ, form='g702_g703', original_sum=1000000, retainage_work=5, retainage_stored=0, name=None, contractor='Builder', rounding={}, created_at='2026-01-01T00:00:00Z')] if contract else []
        self.sov = list(lines or []); self.apps = list(apps or []); self.app_lines = list(app_lines or [])
        self.signature = None; self.blobs = {}; self.log = []
    def _rows(self, name):
        return dict(pay_contracts=self.contracts, sov_lines=self.sov, pay_apps=self.apps, pay_app_lines=self.app_lines, retainage_steps=[])[name]
    def _match(self, rows, q):
        out = rows
        for k, vs in q.items():
            if k in ('select', 'order', 'on_conflict', 'columns', 'limit'): continue
            v = vs[0]
            if v.startswith('eq.'): out = [r for r in out if str(r.get(k)) == v[3:]]
            elif v.startswith('in.('): keep = [x.strip('"') for x in v[4:-1].split(',')]; out = [r for r in out if str(r.get(k)) in keep]
            elif v.startswith('is.null'): out = [r for r in out if r.get(k) is None]
        return out
    def rest(self, route):
        req = route.request; u = urlparse(req.url); name = u.path.rsplit('/', 1)[-1]; q = parse_qs(u.query)
        one = 'pgrst.object' in (req.headers.get('accept') or '')
        send = lambda body, status=200: route.fulfill(status=status, content_type='application/json', body=json.dumps(body))
        if name == 'user_signatures':
            if not self.migrated: return send({'code': 'PGRST205', 'message': "Could not find the table 'public.user_signatures' in the schema cache"}, 404)
            if req.method == 'GET': return send([{'image': self.signature}] if self.signature else [])
            if req.method == 'DELETE': self.signature = None; return send([])
            self.signature = json.loads(req.post_data)['image']; return send([], 201)
        rows = self._rows(name)
        if req.method == 'GET':
            got = self._match(rows, q)
            if name == 'pay_apps': got = sorted(got, key=lambda r: r['number'])
            if name == 'sov_lines': got = sorted(got, key=lambda r: r['sort'])
            return send((got[0] if got else None) if one else got)
        body = json.loads(req.post_data) if req.post_data else None
        self.log.append((req.method, name, body))
        if req.method == 'POST':
            new = body if isinstance(body, list) else [body]; made = []
            for b in new:
                if name == 'pay_app_lines':
                    old = next((r for r in rows if r['pay_app_id'] == b['pay_app_id'] and r['sov_line_id'] == b['sov_line_id']), None)
                    if old: old.update(b); made.append(old); continue
                    b = dict(dict(this_period=0, stored=0, scheduled=None), **b)
                else:
                    b = dict(b, id=str(uuid.uuid4()))
                    if name == 'pay_apps': b = dict(dict(retainage_work=None, retainage_stored=None, certified_sum=None, pdf_read=None, rounding={}, moves=[], **({'review': {}} if self.migrated else {})), **b)
                    if name == 'sov_lines': b = dict(dict(is_heading=False, parent_id=None, change_order_id=None, retainage_rate=None, approved_on=None), **b)
                    if name == 'pay_contracts': b = dict(dict(form='g702_g703', rounding={}), **b)
                rows.append(b); made.append(b)
            return send(made[0] if one else made, 201)
        hit = self._match(rows, q)
        if req.method == 'PATCH' and name == 'pay_apps' and not self.migrated and 'review' in body:
            return send({'code': 'PGRST204', 'message': "Could not find the 'review' column of 'pay_apps' in the schema cache"}, 400)
        if req.method == 'PATCH':
            for r in hit: r.update(body)
            return send(hit)
        if req.method == 'DELETE':
            for r in hit: rows.remove(r)
            return send(hit)
        return send([])
    def files(self, route):
        b = json.loads(route.request.post_data or '{}'); key = b.get('key', '')
        if b.get('action') == 'delete':
            gone = [k for k in b.get('keys', []) if self.blobs.pop(k, None) is not None]
            return route.fulfill(status=200, content_type='application/json', body=json.dumps({'deleted': len(gone), 'failed': 0}))
        if b.get('action') == 'list':
            return route.fulfill(status=200, content_type='application/json', body=json.dumps({'files': [{'key': k, 'size': len(v), 'modified': '2026-12-0%d' % (i % 9 + 1)} for i, (k, v) in enumerate(self.blobs.items()) if k.startswith(key)]}))
        if b.get('action') == 'put':
            while key in self.blobs: key = re.sub(r'(\.pdf)$', r' (2)\1', key)
        route.fulfill(status=200, content_type='application/json', body=json.dumps({'url': 'https://r2.stand-in.test/' + key, 'key': key, 'configured': True}))
    def blob(self, route):
        key = unquote(urlparse(route.request.url).path[1:])
        if route.request.method == 'PUT': self.blobs[key] = route.request.post_data_buffer; return route.fulfill(status=200, body='')
        if key in self.blobs: return route.fulfill(status=200, content_type='application/pdf', body=self.blobs[key])
        route.fulfill(status=404, body='')
    def install(self, ctx, extra=None):
        install(ctx, extra); signed_in(ctx)
        ctx.route(re.compile(r'https://stand-in\.supabase\.co/rest/v1/(pay_contracts|sov_lines|pay_apps|pay_app_lines|retainage_steps|user_signatures)(\?.*)?$'), self.rest)
        ctx.route(re.compile(r'.*/functions/v1/files.*'), self.files)
        ctx.route(re.compile(r'https://r2\.stand-in\.test/.*'), self.blob)
