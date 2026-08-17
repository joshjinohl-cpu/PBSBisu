const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');

const env = fs.readFileSync('c:\\Users\\Administrator\\Documents\\Project\\pbsbisuv2\\.env.local', 'utf-8');
const lines = env.split('\n');
let url, serviceKey;
lines.forEach(l => {
  if (l.trim().startsWith('NEXT_PUBLIC_SUPABASE_URL=')) url = l.split('=')[1].trim();
  if (l.trim().startsWith('SUPABASE_SERVICE_ROLE_KEY=')) serviceKey = l.split('=')[1].trim();
});

const supabase = createClient(url, serviceKey);

async function run() {
  console.log("=== VERIFYING SCHOOL YEAR DELETE FIX ===");
  try {
    // 1. Create a new school year via database insert directly to secure a test ID
    console.log("Creating test school year direct insert...");
    const { data: newSy, error: syErr } = await supabase
      .from('school_years')
      .insert([{
        year_label: 'TEST-9999-SY',
        start_date: new Date().toISOString().split("T")[0],
        end_date: new Date().toISOString().split("T")[0],
        is_active: 0
      }])
      .select()
      .single();

    if (syErr) throw new Error("Failed to create test school year: " + syErr.message);
    const testSyId = newSy.school_year_id;
    console.log("Created test school year ID:", testSyId);

    // 2. Insert dummy credit referencing the school year
    console.log("Inserting dummy credit referencing the ID...");
    const { data: newCredit, error: creditErr } = await supabase
      .from('credits')
      .insert([{
        user_id: 27, // A valid user in test_query/verify_fix
        credit_date: new Date().toISOString().split("T")[0],
        product_name: "Fresh Tilapia",
        quantity: 1,
        unit: "kg",
        unit_price: 150,
        total_amount: 150,
        amount_paid: 0,
        is_paid: false,
        school_year_id: testSyId
      }])
      .select()
      .single();

    if (creditErr) {
      // Clean up school year and abort
      await supabase.from('school_years').delete().eq('school_year_id', testSyId);
      throw new Error("Failed to create credit reference: " + creditErr.message);
    }
    const testCreditId = newCredit.id;
    console.log("Created test credit ID:", testCreditId);

    // 3. Insert dummy cutoff referencing the school year
    console.log("Inserting dummy cutoff referencing the ID...");
    const { data: newCutoff, error: cutoffErr } = await supabase
      .from('cutoffs')
      .insert([{
        cutoff_name: "TEST-CUTOFF",
        start_date: new Date().toISOString().split("T")[0],
        end_date: new Date().toISOString().split("T")[0],
        school_year_id: testSyId
      }])
      .select()
      .single();

    if (cutoffErr) {
      // Clean up and abort
      await supabase.from('credits').delete().eq('id', testCreditId);
      await supabase.from('school_years').delete().eq('school_year_id', testSyId);
      throw new Error("Failed to create cutoff reference: " + cutoffErr.message);
    }
    const testCutoffId = newCutoff.id;
    console.log("Created test cutoff ID:", testCutoffId);

    // 4. Call DELETE API route http://localhost:3000/api/school-years/[id]
    console.log(`Calling DELETE http://localhost:3000/api/school-years/${testSyId}...`);
    const res = await fetch(`http://localhost:3000/api/school-years/${testSyId}`, {
      method: "DELETE"
    });
    console.log("HTTP DELETE status code:", res.status);
    const delResult = await res.json();
    console.log("HTTP DELETE response body:", delResult);

    if (!res.ok) {
      throw new Error("HTTP DELETE request failed with status: " + res.status + ", error: " + JSON.stringify(delResult));
    }

    // 5. Verify referencing rows in credits and cutoffs have school_year_id = null
    console.log("Verifying reference rows updated to null...");
    
    const { data: fetchCredit, error: fcErr } = await supabase
      .from('credits')
      .select('school_year_id')
      .eq('id', testCreditId)
      .single();
    
    if (fcErr) throw new Error("Failed to query test credit: " + fcErr.message);
    console.log("Credit school_year_id after deletion:", fetchCredit.school_year_id); // should be null

    const { data: fetchCutoff, error: fcoErr } = await supabase
      .from('cutoffs')
      .select('school_year_id')
      .eq('id', testCutoffId)
      .single();

    if (fcoErr) throw new Error("Failed to query test cutoff: " + fcoErr.message);
    console.log("Cutoff school_year_id after deletion:", fetchCutoff.school_year_id); // should be null

    const { data: fetchSy, error: fsyErr } = await supabase
      .from('school_years')
      .select('*')
      .eq('school_year_id', testSyId)
      .maybeSingle();

    console.log("School year record after deletion (should be null):", fetchSy);

    // Assertions
    if (fetchCredit.school_year_id !== null) {
      throw new Error(`Assertion failed: Credit school_year_id is ${fetchCredit.school_year_id}, expected null`);
    }
    if (fetchCutoff.school_year_id !== null) {
      throw new Error(`Assertion failed: Cutoff school_year_id is ${fetchCutoff.school_year_id}, expected null`);
    }
    if (fetchSy !== null) {
      throw new Error(`Assertion failed: School year record still exists: ${JSON.stringify(fetchSy)}`);
    }

    console.log("\nALL VERIFICATION TESTS PASSED SUCCESSFULLY! Clean up complete.");

    // Clean up created test data
    console.log("Cleaning up test credit and cutoff data...");
    await supabase.from('credits').delete().eq('id', testCreditId);
    await supabase.from('cutoffs').delete().eq('id', testCutoffId);

  } catch (err) {
    console.error("\nTEST RUN FAILED:", err);
  }
}

run();
