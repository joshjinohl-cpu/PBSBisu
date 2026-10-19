// Metadata/permission probes only. No business rows are returned or modified.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { createClient } = require('@supabase/supabase-js');
const env = require('dotenv').parse(fs.readFileSync('.env.local'));
const server = createClient(env.NEXT_PUBLIC_SUPABASE_URL,
  env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const anonymous = createClient(env.NEXT_PUBLIC_SUPABASE_URL,
  env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });

async function main() {
  let passed = 0;
  const probes = [
    ['Student course relationship', 'student_profiles', 'profile_id,courses(course_id)'],
    ['Rating service inquiry relationship', 'ratings', 'id,service_inquiries(id)'],
    ['Receipt issuer relationship', 'receipts', 'id,users!receipts_issued_by_id_fkey(user_id)'],
    ['Inventory actor relationship', 'inventory_log', 'inventory_log_id,users!inventory_log_performed_by_fkey(user_id)'],
    ['Unambiguous order/customer relationship', 'orders', 'order_id,users(user_id)'],
    ['Existing receipt customer join remains compatible', 'receipts', 'id,orders(order_id,users!fk_orders_customer(user_id))'],
  ];
  for (const [name, table, select] of probes) {
    const { data, error } = await server.from(table).select(select).limit(0);
    assert.equal(error, null, `${name}: ${error?.message}`);
    assert.deepEqual(data, []);
    console.log(`PASS ${name}`);
    passed++;
  }
  const reportQuery = await server.from('orders').select('order_id,order_status:status_types!fk_orders_status(status_name)').limit(0);
  assert.equal(reportQuery.error, null, reportQuery.error?.message);
  console.log('PASS Reports use the canonical order status relationship');
  passed++;
  const args = { p_user_id: 0, p_product_id: 0, p_quantity: 0, p_pickup_date: null };
  const invalid = await server.rpc('create_product_reservation', args);
  assert.equal(invalid.error?.code, '22023', 'Invalid reservation must fail before writing');
  console.log('PASS Atomic reservation RPC deployed and rejects invalid input');
  passed++;
  const denied = await anonymous.rpc('create_product_reservation', args);
  assert.equal(denied.error?.code, '42501', 'Anonymous users must not execute the server-only RPC');
  console.log('PASS Anonymous access to reservation RPC denied');
  passed++;
  for (const [name, params] of [
    ['manage_reservation', { p_id: null, p_action: 'invalid', p_changes: {}, p_actor: null }],
    ['save_school_year', { p_id: -2147483648, p_changes: {} }],
    ['delete_school_year', { p_id: -2147483648 }],
  ]) {
    const denied = await anonymous.rpc(name, params);
    assert.equal(denied.error?.code, '42501', `${name}: anonymous execution must be denied`);
    passed++;
    console.log(`PASS ${name} denies anonymous execution`);
    if (name !== 'delete_school_year') {
      const result = await server.rpc(name, params);
      assert.equal(result.error?.code, name === 'manage_reservation' ? '22023' : 'P0002');
      passed++;
      console.log(`PASS ${name} deployed and rejects invalid input before writes`);
    }
  }
  for (const table of ['users','orders','orders_details','products','ratings','settings','receipts_full','checkout_requests']) {
    const result=await anonymous.from(table).select('*').limit(0);
    assert.equal(result.error?.code,'42501',`${table}: direct public access must be denied`);
    passed++;
  }
  for(const [name,args] of [
    ['checkout_order',{p_user:null,p_request:null,p_payload:{}}],
    ['submit_rating',{p_user:null,p_order:null,p_inquiry:null,p_stars:0,p_comment:''}]
  ]) {
    assert.equal((await anonymous.rpc(name,args)).error?.code,'42501');
    assert.equal((await server.rpc(name,args)).error?.code,'22023');
    passed+=2;
  }
  console.log(`${passed} read-only live checks passed.`);
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
