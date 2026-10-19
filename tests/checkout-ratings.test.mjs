import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { setup } from './helpers/database.mjs';
import { checkoutPayload, ratingPayload } from '../src/lib/checkoutValidation.mjs';

test('checkout and rating input validation', () => {
  assert.throws(()=>checkoutPayload({items:[]}));
  for(const stars of [0,6,1.5,'5']) assert.throws(()=>ratingPayload({order_id:1,stars}));
  assert.throws(()=>ratingPayload({order_id:1,service_inquiry_id:1,stars:5}));
  assert.throws(()=>ratingPayload({stars:5}));
  assert.deepEqual(ratingPayload({order_id:1,stars:5,user_id:999}),{p_order:1,p_inquiry:null,p_stars:5,p_comment:''});
});

test('checkout and ratings transactions',async t=>{
  const db=await setup();
  try {
    await db.exec(readFileSync('src/app/align-db/checkout_ratings_migration.sql','utf8'));
    await db.exec(readFileSync('src/app/align-db/checkout_retention_migration.sql','utf8'));
    await db.exec(readFileSync('src/app/align-db/rating_inquiry_compatibility_migration.sql','utf8'));
    await db.exec(readFileSync('src/app/align-db/harvest_initialization_migration.sql','utf8'));
    await db.exec(`UPDATE users SET contact_number='09123456789' WHERE user_id=100;
      INSERT INTO status_types(status_type_id,status_name) VALUES(5,'archived'),(7,'active');
      INSERT INTO announcement_types(announcement_type_id,type_name) VALUES(1,'Harvest Update');
      INSERT INTO payment_methods(payment_method_id,method_name) VALUES(1,'COD'),(2,'Cash'),(3,'GCASH'),(5,'Credit');
      INSERT INTO settings(id,delivery) VALUES(1,'{"enabled":true,"fee":50}');
      INSERT INTO users(user_id,email,status,contact_number) VALUES(101,'other@invalid.example','active','09123456789');`);
    const scalar=async sql=>Object.values((await db.query(sql)).rows[0])[0];
    const payload={items:[{product_id:100,quantity:2}],payment_method:'CASH',delivery_method:'PICKUP',delivery_address:'Campus',expected_total:20};
    const checkout=async (body=payload,key=randomUUID(),user=100)=>(await db.query('SELECT * FROM checkout_order($1,$2,$3)',[user,key,JSON.stringify(body)])).rows[0];
    let order;
    await t.test('checkout commits once and retries return the same order',async()=>{
      const key=randomUUID(); order=await checkout(payload,key);
      const retry=await checkout(payload,key);
      assert.equal(order.order_id,retry.order_id);
      assert.equal(await scalar('SELECT count(*)::int FROM orders'),1);
      assert.equal(await scalar('SELECT stock_quantity FROM products WHERE product_id=100'),8);
      assert.equal(await scalar('SELECT count(*)::int FROM inventory_log'),1);
      assert.equal(Number(order.total_amount),20);
      await assert.rejects(checkout({...payload,expected_total:1},key),{code:'22023'});
      await assert.rejects(checkout(payload,key,101),{code:'22023'});
    });
    await t.test('price tampering and insufficient stock leave no partial records',async()=>{
      await assert.rejects(checkout({...payload,expected_total:1}),{code:'22023'});
      await assert.rejects(checkout({...payload,items:[{product_id:100,quantity:99}],expected_total:990}),{code:'22023'});
      assert.equal(await scalar('SELECT count(*)::int FROM orders'),1);
      assert.equal(await scalar('SELECT count(*)::int FROM checkout_requests'),1);
      assert.equal(await scalar('SELECT stock_quantity FROM products WHERE product_id=100'),8);
    });
    await t.test('credit failure rolls back order, details, stock, log and request',async()=>{
      await db.exec('ALTER TABLE credits ADD CONSTRAINT test_credit_failure CHECK (total_amount<0)');
      await assert.rejects(checkout({...payload,payment_method:'CREDIT'}),{code:'23514'});
      assert.equal(await scalar('SELECT count(*)::int FROM orders'),1);
      assert.equal(await scalar('SELECT count(*)::int FROM orders_details'),1);
      assert.equal(await scalar('SELECT stock_quantity FROM products WHERE product_id=100'),8);
      await db.exec('ALTER TABLE credits DROP CONSTRAINT test_credit_failure');
      await checkout({...payload,payment_method:'CREDIT'});
      assert.equal(Number(await scalar('SELECT total_amount FROM credits')),20);
    });
    await t.test('duplicate product entries aggregate stock and line totals',async()=>{
      await checkout({...payload,items:[{product_id:100,quantity:1},{product_id:100,quantity:1}]});
      assert.equal(await scalar('SELECT stock_quantity FROM products WHERE product_id=100'),4);
      assert.equal(await scalar('SELECT count(*)::int FROM orders_details'),3);
    });
    await t.test('ratings enforce ownership, completion, one target and uniqueness',async()=>{
      const rate=async(user,orderId=Number(order.order_id),inq=null)=>db.query('SELECT * FROM submit_rating($1,$2,$3,5,$4)',[user,orderId,inq,'Good']);
      await assert.rejects(rate(100),{code:'42501'});
      await db.query('UPDATE orders SET status_type_id=14 WHERE order_id=$1',[order.order_id]);
      await assert.rejects(rate(101),{code:'42501'});
      await assert.rejects(rate(100,null,null),{code:'22023'});
      await rate(100);
      await assert.rejects(rate(100),{code:'23505'});
      assert.equal(await scalar('SELECT count(*)::int FROM ratings'),1);
    });
    await t.test('new functions and idempotency records are not exposed to public roles',async()=>{
      for(const role of ['anon','authenticated']) {
        assert.equal(await scalar(`SELECT has_function_privilege('${role}','checkout_order(integer,uuid,jsonb)','EXECUTE')`),false);
        assert.equal(await scalar(`SELECT has_function_privilege('${role}','submit_rating(integer,integer,integer,integer,text)','EXECUTE')`),false);
        assert.equal(await scalar(`SELECT has_table_privilege('${role}','checkout_requests','SELECT')`),false);
      }
    });
    await t.test('service inquiry ratings enforce accepted status and ownership',async()=>{
      await db.exec("INSERT INTO auxiliary_services(id,name,price) VALUES(100,'Test service',10); INSERT INTO service_inquiries(id,user_id,service_id,quantity,status_type_id) VALUES(100,100,100,1,1)");
      await assert.rejects(db.query("SELECT submit_rating(100,NULL,100,5,'Good')"),{code:'42501'});
      await db.exec('UPDATE service_inquiries SET status_type_id=6 WHERE id=100');
      await assert.rejects(db.query("SELECT submit_rating(101,NULL,100,5,'Good')"),{code:'42501'});
      await db.query("SELECT submit_rating(100,NULL,100,5,'Good')");
      await assert.rejects(db.query("SELECT submit_rating(100,NULL,100,5,'Good')"),{code:'23505'});
    });
    await t.test('server-only access migration revokes public access on every table',async()=>{
      await db.exec('GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated');
      await db.exec(readFileSync('src/app/align-db/server_access_migration.sql','utf8'));
      const {rows}=await db.query("SELECT relname,relrowsecurity FROM pg_class JOIN pg_namespace n ON n.oid=relnamespace WHERE n.nspname='public' AND relkind='r'");
      for(const row of rows) {
        assert.equal(row.relrowsecurity,true);
        for(const role of ['anon','authenticated']) {
          assert.equal(await scalar(`SELECT has_table_privilege('${role}','${row.relname}','SELECT,INSERT,UPDATE,DELETE')`),false);
        }
      }
    });
    await t.test('automatic harvest initialization never replenishes a sold-out product twice',async()=>{
      await db.exec("INSERT INTO products(product_id,product_name,price,stock_quantity,is_active,is_deleted) VALUES(102,'New harvest',10,0,true,false); INSERT INTO announcements(title,product_id,available_date,max_reservation_limit,is_deleted) VALUES('New harvest',102,CURRENT_DATE,5,false)");
      assert.equal(await scalar('SELECT initialize_harvest_stock(100)'),1);
      assert.equal(await scalar('SELECT stock_quantity FROM products WHERE product_id=102'),5);
      await db.exec('UPDATE products SET stock_quantity=0 WHERE product_id=102');
      assert.equal(await scalar('SELECT initialize_harvest_stock(100)'),0);
      assert.equal(await scalar('SELECT stock_quantity FROM products WHERE product_id=102'),0);
    });
  } finally { await db.close(); }
});
