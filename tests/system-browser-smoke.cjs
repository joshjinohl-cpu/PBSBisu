// Read-only browser smoke test. Uses a short-lived synthetic admin session;
// it does not verify a user's password or perform checkout/payment writes.
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const jwt = require('jsonwebtoken');
const { createClient } = require('@supabase/supabase-js');
const env = require('dotenv').parse(fs.readFileSync('.env.local'));
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const origin = 'http://localhost:3100';
const mode = process.argv.includes('--customer') ? 'customer' : process.argv.includes('--public') ? 'public' : 'admin';

async function main() {
  fs.mkdirSync('tmp', { recursive: true });
  const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL,
    env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  const { data: accounts, error } = await db.from('users')
    .select('user_id,status,user_role_id,user_roles!inner(role_name)').is('deleted_at', null);
  if (error) throw Error(error.message);
  const admin = accounts.find(a => mode === 'customer' ? !['admin','staff'].includes(a.user_roles.role_name.toLowerCase()) && a.status === 'active' : a.user_roles.role_name.toLowerCase() === 'admin');
  if (!admin || !env.JWT_SECRET) throw Error('An admin and configured JWT_SECRET are required for session smoke tests.');
  const token = jwt.sign({ userId: admin.user_id, role: admin.user_roles.role_name, userRoleId: admin.user_role_id }, env.JWT_SECRET, { expiresIn: '10m' });
  const headers = { Authorization: `Bearer ${token}` };
  const report = { session: mode + '; synthetic session; password login not exercised', api: [], pages: [], errors: [], failedRequests: [], blockedWrites: 0 };
  for (const [route, auth, expected] of (mode === 'admin' ? [
    ['/api/receipts', false, 401], ['/api/receipts', true, 200],
    ['/api/admin/receipts/options', true, 200], ['/api/admin/reservations', true, 200],
    ['/api/school-years', true, 200], ['/api/products', false, 200],
  ] : [])) {
    const response = await fetch(origin + route, { headers: auth ? headers : {} });
    report.api.push({ route, authenticated: auth, expected, actual: response.status, passed: response.status === expected });
    await response.arrayBuffer();
  }
  const browser = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--remote-debugging-port=9334', `--user-data-dir=${path.resolve('tmp/system-smoke-profile')}`, 'about:blank',
  ], { windowsHide: true, stdio: 'ignore' });
  browser.on('error', e => report.errors.push(e.message));
  let socket;
  try {
    let targets;
    for (let i = 0; i < 30; i++) {
      try { targets = await (await fetch('http://127.0.0.1:9334/json')).json(); break; } catch { await delay(300); }
    }
    if (!targets) throw Error('Headless Chrome did not start.');
    socket = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
    await new Promise((resolve, reject) => { socket.addEventListener('open', resolve, { once: true }); socket.addEventListener('error', reject, { once: true }); });
    let id = 0;
    let currentRoute = '';
    const pending = new Map();
    const send = (method, params = {}) => new Promise((resolve, reject) => {
      const key = ++id;
      pending.set(key, { resolve, reject });
      socket.send(JSON.stringify({ id: key, method, params }));
    });
    socket.addEventListener('message', async event => {
      const message = JSON.parse(event.data);
      if (message.id) {
        const entry = pending.get(message.id);
        if (!entry) return;
        pending.delete(message.id);
        message.error ? entry.reject(Error(message.error.message)) : entry.resolve(message.result);
      }
      if (message.method === 'Runtime.exceptionThrown') {
        report.errors.push({ route: currentRoute, message: message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text });
      }
      if (message.method === 'Network.responseReceived' && message.params.response.status >= 400) {
        const response = message.params.response;
        const url = new URL(response.url);
        report.failedRequests.push({ route: currentRoute, path: url.pathname, status: response.status });
      }
      if (message.method === 'Fetch.requestPaused') {
        const { requestId, request } = message.params;
        const url = new URL(request.url);
        if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method) || /auto-archive|check-harvest/.test(url.pathname)) {
          report.blockedWrites++;
          await send('Fetch.fulfillRequest', { requestId, responseCode: 200,
            responseHeaders: [{ name: 'Content-Type', value: 'application/json' }, { name: 'Access-Control-Allow-Origin', value: '*' }],
            body: Buffer.from('{}').toString('base64') });
        } else await send('Fetch.continueRequest', { requestId });
      }
    });
    const evaluate = async expression => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result.value;
    await send('Page.enable');
    await send('Runtime.enable');
    await send('Network.enable');
    await send('Fetch.enable', { patterns: [{ urlPattern: '*supabase*' }, { urlPattern: '*/api/*' }] });
    const resetScript = await send('Page.addScriptToEvaluateOnNewDocument', { source: 'localStorage.clear(); sessionStorage.clear();' });
    await send('Page.navigate', { url: origin + '/signin' });
    await delay(1000);
    await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: resetScript.identifier });
    const session = { token, userRole: admin.user_roles.role_name, user_id: String(admin.user_id),
      user: JSON.stringify({ id: admin.user_id, user_id: admin.user_id, role: admin.user_roles.role_name, user_role_id: admin.user_role_id, fullname: 'System check' }) };
    if (mode !== 'public') await evaluate(`Object.entries(${JSON.stringify(session)}).forEach(([key,value])=>localStorage.setItem(key,value))`);
    if (mode === 'customer') {
      const {data:product,error}=await db.from('products').select('product_id,product_name,price').eq('is_deleted',false).eq('is_active',true).gt('stock_quantity',0).limit(1).maybeSingle();
      if(error || !product) throw Error('An available product is required for checkout render verification.');
      await evaluate(`localStorage.setItem('pendingOrder',${JSON.stringify(JSON.stringify([{...product,qty:1,category:'Fish Product'}]))})`);
    }
    for (const route of (mode === 'public' ? ['/', '/signin', '/signup', '/catalog'] : mode === 'customer' ? ['/dashboard?tab=Catalog','/dashboard?tab=Orders','/dashboard/reservation','/dashboard/settings','/track-order','/checkout'] : ['/catalog', '/dashboard/settings', ...['Overview', 'Inventory', 'Orders', 'Reservations', 'Customers', 'Reports', 'SchoolYears', 'Credits', 'Ratings', 'Archive', 'Receipts'].map(tab => '/dashboard?tab=' + tab)])) {
      currentRoute = route;
      await send('Page.navigate', { url: origin + route });
      await delay(1800);
      report.pages.push(await evaluate(`({route:${JSON.stringify(route)},actual:location.pathname+location.search,rendered:document.body.innerText.length>100,applicationError:/Application error: a client-side exception/.test(document.body.innerText)})`));
    }
    await evaluate('localStorage.clear();sessionStorage.clear()');
    await send('Browser.close');
  } finally { socket?.close(); browser.kill(); }
  report.passed = report.api.every(r => r.passed) && report.pages.every(p => p.rendered && !p.applicationError) && !report.errors.length && !report.failedRequests.length;
  fs.writeFileSync(`tmp/system-smoke-${mode}-results.json`, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  if (!report.passed) process.exitCode = 1;
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
