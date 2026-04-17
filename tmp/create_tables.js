const fs = require('fs');
const env = fs.readFileSync('c:\\Users\\Administrator\\Documents\\Project\\pbsbisuv2\\.env.local', 'utf-8');
const lines = env.split('\n');
let url, serviceKey;
lines.forEach(l => {
  if (l.startsWith('NEXT_PUBLIC_SUPABASE_URL=')) url = l.split('=')[1].trim();
  if (l.startsWith('SUPABASE_SERVICE_ROLE_KEY=')) serviceKey = l.split('=')[1].trim();
});

const sql = `
-- Create cutoffs table
CREATE TABLE IF NOT EXISTS cutoffs (
  id SERIAL PRIMARY KEY,
  cutoff_name TEXT NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  school_year_id INTEGER REFERENCES school_years(id),
  total_sales NUMERIC(12,2) DEFAULT 0,
  total_orders INTEGER DEFAULT 0,
  status TEXT DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Create receipts table
CREATE TABLE IF NOT EXISTS receipts (
  id SERIAL PRIMARY KEY,
  order_id INTEGER REFERENCES orders(order_id),
  receipt_number TEXT NOT NULL UNIQUE,
  issued_date TIMESTAMPTZ DEFAULT now(),
  amount NUMERIC(12,2) NOT NULL,
  payment_method TEXT,
  issued_by UUID,
  customer_name TEXT,
  items_summary TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS but allow all for now (anon key access)
ALTER TABLE cutoffs ENABLE ROW LEVEL SECURITY;
ALTER TABLE receipts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow all access to cutoffs" ON cutoffs FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all access to receipts" ON receipts FOR ALL USING (true) WITH CHECK (true);
`;

async function run() {
  // Use the Supabase SQL endpoint (requires service_role key)
  const res = await fetch(`${url}/rest/v1/rpc/`, {
    method: 'POST',
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ query: sql })
  });
  
  // If RPC doesn't work, try the pg endpoint directly
  if (res.status !== 200) {
    console.log("RPC failed:", res.status, await res.text());
    
    // Alternative: Use the Supabase Management API SQL endpoint
    const sqlRes = await fetch(`${url}/pg/query`, {
      method: 'POST',
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ query: sql })
    });
    
    if (sqlRes.status !== 200) {
      console.log("PG query failed:", sqlRes.status, await sqlRes.text());
      
      // Last resort: try via /sql endpoint 
      // Supabase doesn't expose a raw SQL endpoint via REST API for good security reasons.
      // The tables need to be created through the Supabase Dashboard SQL Editor.
      console.log("\n=== SQL TO RUN IN SUPABASE DASHBOARD ===");
      console.log(sql);
      console.log("=== END SQL ===");
    } else {
      console.log("PG query success:", await sqlRes.text());
    }
  } else {
    console.log("RPC success:", await res.text());
  }
}
run();
