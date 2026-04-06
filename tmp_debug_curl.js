async function go() {
  try {
    const res = await fetch("http://localhost:3000/api/admin/reservations/2cbaccdb-e48d-46b7-912b-805567323199", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ payment_status: "Paid" })
    });
    const text = await res.text();
    console.log("Status:", res.status);
    console.log("Response:", text);
  } catch (err) {
    console.error("Fetch err:", err);
  }
}
go();
