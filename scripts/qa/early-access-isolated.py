#!/usr/bin/env python3
"""Isolated early-access registration test.

Runs the real server.mjs against a brand-new temporary SQLite folder with a minimal environment
(no production settings, no email keys), blocks and logs any outbound fetch from the server, and
fails if the browser requests anything that is not on 127.0.0.1. Nothing here can reach production.

Usage: python3 scripts/qa/early-access-isolated.py  (needs Chrome and Python Playwright)
Writes results to stdout as JSON and exits non-zero on any failed check.
"""
import json, os, re, shutil, sqlite3, subprocess, sys, tempfile, time, urllib.request, urllib.error
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
NO_NET = "const real=globalThis.fetch;globalThis.fetch=async(u,...a)=>{process.stderr.write('OUTBOUND-FETCH-BLOCKED '+String(u&&u.url||u)+'\\n');throw new Error('outbound fetch blocked in isolated test');};"

results = {'checks': [], 'outboundFetches': [], 'nonLocalRequests': []}

def check(name, ok, detail=None):
    results['checks'].append({'check': name, 'pass': bool(ok), **({'detail': detail} if detail is not None else {})})

class Server:
    def __init__(self, port):
        self.port, self.dir = port, tempfile.mkdtemp(prefix='asryo-ea-')
        hook = os.path.join(self.dir, 'no-net.mjs')
        open(hook, 'w').write(NO_NET)
        env = {'PATH': os.environ['PATH'], 'HOME': self.dir, 'PORT': str(port), 'DATA_DIR': os.path.join(self.dir, 'data'),
               'APP_ORIGIN': f'http://127.0.0.1:{port}'}
        self.log = open(os.path.join(self.dir, 'server.log'), 'w+')
        self.proc = subprocess.Popen(['node', '--import', hook, 'server.mjs'], cwd=ROOT, env=env, stdout=self.log, stderr=subprocess.STDOUT)
        for _ in range(100):
            try:
                urllib.request.urlopen(f'http://127.0.0.1:{port}/api/early-access/status', timeout=1); return
            except Exception:
                time.sleep(0.1)
        raise RuntimeError('server did not start')
    def url(self, p=''): return f'http://127.0.0.1:{self.port}{p}'
    def rows(self):
        con = sqlite3.connect(os.path.join(self.dir, 'data', 'asryo.sqlite'))
        con.row_factory = sqlite3.Row
        r = [dict(x) for x in con.execute('SELECT email,consent_at,verified_at,unsubscribed_at,design_preference,size_preference,unsubscribe_token_hash IS NOT NULL AS has_cancel FROM early_access ORDER BY email')]
        con.close(); return r
    def stop(self):
        self.proc.terminate(); self.proc.wait(10)
        self.log.seek(0)
        for line in self.log.read().splitlines():
            if 'OUTBOUND-FETCH-BLOCKED' in line: results['outboundFetches'].append(line)
        self.log.close(); shutil.rmtree(self.dir, ignore_errors=True)

def post(srv, path, body, raw=None, origin=None):
    data = raw if raw is not None else json.dumps(body).encode()
    req = urllib.request.Request(srv.url(path), data=data, method='POST', headers={'Content-Type': 'application/json', 'Origin': origin or srv.url()})
    try:
        r = urllib.request.urlopen(req, timeout=5); return r.status, json.loads(r.read() or b'{}')
    except urllib.error.HTTPError as e:
        try: return e.code, json.loads(e.read() or b'{}')
        except Exception: return e.code, {}

def get(srv, path):
    try:
        r = urllib.request.urlopen(srv.url(path), timeout=5); return r.status, r.read()
    except urllib.error.HTTPError as e:
        return e.code, e.read()

def ui_tests(pw):
    srv = Server(8791)
    try:
        b = pw.chromium.launch(executable_path=CHROME, headless=True, args=['--no-sandbox'])
        for vp_name, vp in [('desktop', {'width': 1440, 'height': 900}), ('mobile', {'width': 390, 'height': 844, 'is_mobile': True, 'has_touch': True})]:
            ctx = b.new_context(service_workers='block', viewport={'width': vp['width'], 'height': vp['height']}, **({k: v for k, v in vp.items() if k in ('is_mobile', 'has_touch')}))
            posts, errors = [], []
            def on_req(r):
                if not r.url.startswith('http://127.0.0.1:'): results['nonLocalRequests'].append(r.url)
                if r.method == 'POST' and r.url.endswith('/api/early-access'): posts.append(r.post_data)
            ctx.on('request', on_req)
            ctx.route(re.compile(r'^(?!http://127\.0\.0\.1:).*'), lambda route: route.abort())
            pg = ctx.new_page()
            pg.on('pageerror', lambda e: errors.append(str(e)))
            pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
            pg.goto(srv.url('/'), wait_until='load'); pg.wait_for_timeout(800)
            form = pg.locator('[data-early-access-form]')
            status = form.locator('[role="status"]')
            submit = form.locator('button[type="submit"]')
            check(f'{vp_name}: form enabled against isolated API', submit.is_enabled(), status.inner_text())
            check(f'{vp_name}: status says interest only, not a subscription', 'not a verified subscription' in status.inner_text())
            if vp_name == 'desktop':
                form.locator('input[type="email"]').fill('qa+ui1@example.test')
                submit.click(); pg.wait_for_timeout(300)
                check('desktop: missing consent blocked by the browser (no request sent)', len(posts) == 0 and len(srv.rows()) == 0)
                form.locator('input[type="email"]').fill('not-an-email')
                form.locator('[name="consent"]').check()
                submit.click(); pg.wait_for_timeout(300)
                check('desktop: invalid email blocked by the browser (no request sent)', len(posts) == 0 and len(srv.rows()) == 0)
                form.locator('input[type="email"]').fill('qa+ui1@example.test')
                form.locator('[name="design"]').select_option('speed-division')
                form.locator('[name="size"]').select_option('M')
                submit.click(); form.locator('[role="status"]', has_text='saved').wait_for(timeout=5000)
                rows = srv.rows()
                check('desktop: valid registration saved once', len(rows) == 1 and rows[0]['email'] == 'qa+ui1@example.test' and rows[0]['design_preference'] == 'speed-division' and rows[0]['size_preference'] == 'M', rows)
                check('desktop: saved as unverified interest with a cancellation token', rows and rows[0]['verified_at'] is None and rows[0]['has_cancel'] == 1)
                link = status.locator('a')
                check('desktop: private cancellation link shown', link.count() == 1 and re.match(r'^/unsubscribe\.html\?token=[a-f0-9]{64}$', link.get_attribute('href') or ''))
                cancel_href = link.get_attribute('href')
                check('desktop: form cleared after success', form.locator('input[type="email"]').input_value() == '' and not form.locator('[name="consent"]').is_checked())
                form.locator('input[type="email"]').fill('QA+UI1@example.test')
                form.locator('[name="size"]').select_option('L')
                form.locator('[name="consent"]').check()
                submit.click(); form.locator('[role="status"]', has_text='saved').wait_for(timeout=5000)
                rows = srv.rows()
                check('desktop: duplicate (different case) updates the same record, no second row', len(rows) == 1 and rows[0]['size_preference'] == 'L', rows)
                pg.goto(srv.url(cancel_href)); pg.wait_for_timeout(500)
                pg.locator('#unsubscribeForm button').click(); pg.wait_for_timeout(500)
                old_msg = pg.locator('#unsubscribeStatus').inner_text()
                check('desktop: replaced cancellation link is refused and says so (record kept)', srv.rows()[0]['unsubscribed_at'] is None and 'no longer valid' in old_msg, {'pageMessage': old_msg})
                results['finding_staleCancelLinkMessage'] = old_msg
            else:
                form.locator('input[type="email"]').fill('qa+mobile@example.test')
                form.locator('[name="consent"]').check()
                submit.click(); form.locator('[role="status"]', has_text='saved').wait_for(timeout=5000)
                new_href = status.locator('a').get_attribute('href')
                check('mobile: valid registration saved', any(r['email'] == 'qa+mobile@example.test' for r in srv.rows()))
                pg.goto(srv.url(new_href)); pg.wait_for_timeout(500)
                pg.locator('#unsubscribeForm button').click(); pg.wait_for_timeout(500)
                msg = pg.locator('#unsubscribeStatus').inner_text()
                row = [r for r in srv.rows() if r['email'] == 'qa+mobile@example.test'][0]
                check('mobile: cancellation link withdraws the record', 'unsubscribed' in msg and row['unsubscribed_at'] is not None, msg)
            expected = [e for e in errors if 'status of 400' in e]
            if expected: results.setdefault('expectedNetworkErrors', []).extend(f'{vp_name}: {e} (the deliberately replaced cancellation link)' for e in expected)
            check(f'{vp_name}: no JavaScript or console errors (apart from the expected 400 for the replaced link)', not [e for e in errors if e not in expected] and len(expected) <= (1 if vp_name == 'desktop' else 0), errors)
            ctx.close()
        b.close()
        results['uiRows'] = srv.rows()
    finally:
        srv.stop()

def api_tests():
    srv = Server(8792)
    try:
        s, _ = get(srv, '/api/early-access/status')
        st = json.loads(get(srv, '/api/early-access/status')[1])
        check('API: status reports interest-only mode without email keys', s == 200 and st == {'enabled': False, 'acceptingInterest': True, 'emailVerificationAvailable': False, 'doubleOptIn': True}, st)
        c, _ = post(srv, '/api/early-access', {'email': 'qa+a@example.test', 'consent': False}); check('API: consent false rejected', c == 400, c)
        c, _ = post(srv, '/api/early-access', {'email': 'qa+a@example.test', 'consent': 'true'}); check('API: consent must be boolean true', c == 400, c)
        c, _ = post(srv, '/api/early-access', {'email': 'bad@', 'consent': True}); check('API: malformed email rejected', c == 400, c)
        c, _ = post(srv, '/api/early-access', {'email': 'qa+bot@example.test', 'consent': True, 'website': 'http://spam'}); check('API: honeypot accepted silently', c == 202, c)
        check('API: honeypot and rejected requests stored nothing', srv.rows() == [], srv.rows())
        c, _ = post(srv, '/api/early-access', {'email': 'qa+b@example.test', 'consent': True}); check('API: fifth request in an hour rate limited', c == 429, c)
    finally:
        srv.stop()
    srv = Server(8793)
    try:
        c, _ = post(srv, '/api/early-access', {'email': 'qa+c@example.test', 'consent': True, 'design': 'unknown'}); check('API: unknown design rejected', c == 400, c)
        c, _ = post(srv, '/api/early-access', None, raw=b'[1,2]'); check('API: non-object body rejected', c == 400, c)
        c, _ = post(srv, '/api/early-access', None, raw=b'{bad json'); check('API: malformed JSON rejected', c in (400, 413), c)
        c, _ = post(srv, '/api/early-access', {'email': 'qa+d@example.test', 'consent': True, 'pad': 'x' * 3000}); check('API: oversized body rejected', c in (400, 413), c)
        c, _ = post(srv, '/api/early-access/unsubscribe', {'token': 'nope'}); check('API: invalid cancellation token rejected', c == 400, c)
        c, _ = post(srv, '/api/early-access/unsubscribe', {'token': 'a' * 64}); check('API: unknown cancellation token rejected, not reported as success', c == 400, c)
        c, _ = post(srv, '/api/early-access', {'email': 'qa+e@example.test', 'consent': True}, origin='https://attacker.example'); check('API: cross-origin signup rejected', c == 403, c)
        c, _ = get(srv, '/api/early-access/verify?token=' + '0' * 64); check('API: unknown verification token rejected', c == 400, c)
        check('API: none of these stored a row', srv.rows() == [], srv.rows())
    finally:
        srv.stop()

with sync_playwright() as pw:
    ui_tests(pw)
api_tests()
check('server made no outbound requests', not results['outboundFetches'], results['outboundFetches'])
check('browser made no requests outside 127.0.0.1', not results['nonLocalRequests'], results['nonLocalRequests'])
results['passed'] = sum(c['pass'] for c in results['checks']); results['failed'] = sum(not c['pass'] for c in results['checks'])
print(json.dumps(results, indent=1, default=str))
sys.exit(1 if results['failed'] else 0)
