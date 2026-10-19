const fs=require('node:fs');
const assert=require('node:assert/strict');
const jwt=require('jsonwebtoken');
const {createClient}=require('@supabase/supabase-js');
const env=require('dotenv').parse(fs.readFileSync('.env.local'));
async function main(){
  const db=createClient(env.NEXT_PUBLIC_SUPABASE_URL,env.SUPABASE_SECRET_KEY||env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false}});
  const {data:users,error}=await db.from('users').select('user_id,status,user_roles!inner(role_name)').is('deleted_at',null);
  if(error)throw error;
  const admin=users.find(u=>u.user_roles.role_name==='admin');
  const customer=users.find(u=>!['admin','staff'].includes(u.user_roles.role_name)&&u.status==='active');
  assert.ok(admin);assert.ok(customer,'Active customer fixture is required; no account is created');
  const token=u=>jwt.sign({userId:u.user_id},env.JWT_SECRET,{expiresIn:'5m'});
  let passed=0;
  async function probe(path,user,expected=200,method='GET',body){
    const res=await fetch('http://localhost:3100'+path,{method,headers:{'Content-Type':'application/json',...(user?{Authorization:`Bearer ${typeof user==='string'?user:token(user)}`}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
    assert.equal(res.status,expected,`${method} ${path}`);passed++;
    const text=await res.text();return text?JSON.parse(text):null;
  }
  await probe('/api/data/products?select=product_id,product_category(category_name)&limit=1',null);
  await probe('/api/data/users',null,401);
  await probe('/api/data/users?select=secret:password',admin,403);
  await probe('/api/data/products?select=orders(*)',null,403);
  await probe('/api/data/receipts',customer,403);
  const own=await probe('/api/data/users?select=*&user_id=eq.'+admin.user_id,customer);
  assert.ok(own.every(u=>u.user_id===customer.user_id&&!('password'in u)));
  const orders=await probe('/api/data/orders?select=order_id,user_id&user_id=eq.'+admin.user_id,customer);
  assert.ok(orders.every(o=>o.user_id===customer.user_id));
  await probe('/api/data/orders_details?select=quantity,products(product_name)&limit=1',customer);
  await probe('/api/data/users',customer,403,'PATCH',{user_role_id:1});
  await probe('/api/data/ratings',customer,403,'POST',{stars:5,user_id:admin.user_id});
  for(const path of ['/api/credits','/api/cutoffs','/api/school-years','/api/admin/reservations']){
    await probe(path,null,401);await probe(path,customer,403);await probe(path,admin);
  }
  await probe('/api/ratings',null);
  await probe('/api/ratings?admin=true',null,401);
  await probe('/api/ratings?admin=true',admin);
  await probe('/api/ratings',null,401,'POST',{});
  await probe('/api/ratings',customer,400,'POST',{stars:1.5,order_id:1});
  await probe('/api/checkout',null,401,'POST',{});
  await probe('/api/checkout',customer,400,'POST',{items:[]});
  await probe('/api/account/password',null,401,'POST',{});
  await probe('/api/account/password',customer,400,'POST',{newPassword:'short',currentPassword:'invalid'});
  await probe('/api/paymongo',null,401,'POST',{});
  await probe('/api/auth/signup',null,401,'POST',{userType:'admin'});
  const verification=jwt.sign({userId:admin.user_id,purpose:'email_verification'},env.JWT_SECRET,{expiresIn:'5m'});
  await probe('/api/data/users',verification,401);
  console.log(`${passed} security API checks passed; no valid business writes submitted.`);
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
