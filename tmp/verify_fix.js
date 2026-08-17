process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection:', reason);
});
process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
});

async function test() {
  try {
    console.log("Calling GET http://localhost:3000/api/credits...");
    const res = await fetch("http://localhost:3000/api/credits");
    console.log("GET credits status:", res.status);
    const json = await res.json();
    console.log("GET response count:", json.length);
    if (json.length > 0) {
      console.log("First item:", json[0]);
    }
  } catch (err) {
    console.error("GET credits HTTP request error:", err);
  }

  try {
    console.log("\nCalling POST http://localhost:3000/api/credits with product_id...");
    const res = await fetch("http://localhost:3000/api/credits", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        user_id: 27,
        total_amount: 1500,
        product_id: 1, // Fresh Tilapia
        quantity: 10,
        unit: "kg",
        unit_price: 150,
        notes: "Automated test verify_fix.js"
      })
    });
    console.log("POST credits status:", res.status);
    const json = await res.json();
    console.log("POST response:", json);
  } catch (err) {
    console.error("POST credits HTTP request error:", err);
  }
}
test();
