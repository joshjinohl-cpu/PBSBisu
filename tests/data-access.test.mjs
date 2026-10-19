import {test} from 'node:test';
import assert from 'node:assert/strict';
import {authorizeData,scrubData} from '../src/lib/dataAccess.mjs';
const customer={userId:7,role:'student'};
const check=(table,method='GET',query='',body=null,user=customer)=>authorizeData(table,method,new URLSearchParams(query),body,user);
test('private records require a verified user and customer ownership is forced',()=>{
  assert.throws(()=>check('users','GET','',null,null));
  const result=check('orders','GET','user_id=eq.99&or=(user_id.eq.99)&select=*,users(fname)');
  assert.equal(result.params.get('user_id'),'eq.7');
  assert.throws(()=>check('receipts'));
  assert.throws(()=>check('users','PATCH','',{user_role_id:1}));
  assert.throws(()=>check('orders','POST','',{user_id:7}));
  assert.throws(()=>check('ratings','POST','',{user_id:7}));
});
test('public relation traversal, secret aliases and RPC paths are denied',()=>{
  for(const selection of ['orders(*)','users(*)','product_category(products(*))']) assert.throws(()=>check('products','GET','select='+selection,null,null));
  assert.throws(()=>check('users','GET','select=secret:password'));
  assert.throws(()=>check('users','GET','password=like.a*'));
  assert.throws(()=>check('rpc/checkout_order'));
  assert.deepEqual(scrubData({password:'secret',users:{password:'nested',fname:'A'}}),{users:{fname:'A'}});
});
test('customer order details enforce owning-order join and profile updates cannot change identity',()=>{
  const params=check('orders_details','GET','select=*,products(product_name)').params;
  assert.equal(params.get('access_owner.user_id'),'eq.7');
  assert.match(params.get('select'),/access_owner:orders!inner/);
  assert.throws(()=>check('student_profiles','POST','',{user_id:99,student_id_number:'123'}));
  assert.doesNotThrow(()=>check('users','PATCH','user_id=eq.99',{address:'Campus'}));
  assert.throws(()=>check('users','PATCH','',{user_role_id:1},{role:'staff',userId:3}));
});
