// Tests rejected requests only. No valid business mutations or email requests.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const { createClient } = require('@supabase/supabase-js');
const env = require('dotenv').parse(fs.readFileSync('.env.local'));
const origin = 'http://localhost:3100';
async function main() {
  const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  const { data: users, error } = await db.from('users').select('user_id,user_roles!inner(role_name)').is('deleted_at',null);
  if (error) throw error;
  const admin = users.find(u => u.user_roles.role_name.toLowerCase() === 'admin');
  assert.ok(admin);
  const token = jwt.sign({ userId:admin.user_id },env.JWT_SECRET,{ expiresIn:'5m' });
  let passed = 0;
  for (const [method, route] of [['PATCH','/api/admin/reservations/invalid'],['DELETE','/api/admin/reservations/invalid'],['POST','/api/school-years'],['PATCH','/api/school-years/invalid'],['DELETE','/api/school-years/invalid']]) {
    for (const authenticated of [false,true]) {
      const response = await fetch(origin+route,{ method, headers:{ 'Content-Type':'application/json', ...(authenticated ? { Authorization:`Bearer ${token}` } : {}) }, ...(method==='DELETE' ? {} : { body:'{}' }) });
      assert.equal(response.status,authenticated ? 400 : 401,`${method} ${route}`);
      await response.arrayBuffer(); passed++;
    }
  }
  const customer = users.find(u => !['admin','staff'].includes(u.user_roles.role_name.toLowerCase()));
  if (customer) {
    const customerToken = jwt.sign({ userId:customer.user_id },env.JWT_SECRET,{ expiresIn:'5m' });
    for (const route of ['/api/admin/reservations/invalid','/api/school-years/invalid']) {
      const response = await fetch(origin+route,{ method:'DELETE',headers:{ Authorization:`Bearer ${customerToken}` } });
      assert.equal(response.status,403); await response.arrayBuffer(); passed++;
    }
  }
  console.log(`${passed} API rejection checks passed; no business mutations submitted.`);
}
main().catch(error => { console.error(error.message); process.exitCode=1; });
