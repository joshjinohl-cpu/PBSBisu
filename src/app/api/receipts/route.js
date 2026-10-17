import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { apiAuthErrorResponse, requireApiUser } from "@/lib/apiAuth";
import { NextResponse } from "next/server";

const RECEIPT_MANAGERS = ["admin", "staff"];

export async function GET(request) {
  try {
    await requireApiUser(request, RECEIPT_MANAGERS);
    const { data, error } = await getSupabaseAdmin()
      .from("receipts")
      .select(`id, receipt_number, amount, notes, items_summary, issued_date, order_id, customer_name, payment_method,
        orders (payment_method_id, users!fk_orders_customer (fname, lname))`)
      .order("issued_date", { ascending: false });

    if (error) throw error;
    return NextResponse.json(data || []);
  } catch (err) {
    if (err?.name === "ApiAuthError") return apiAuthErrorResponse(err);
    console.error("GET /api/receipts error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const authUser = await requireApiUser(request, RECEIPT_MANAGERS);
    const body = await request.json();
    
    const { order_id, receipt_number, amount, payment_method, customer_name, items_summary, notes } = body;

    if (!receipt_number || !amount) {
      return NextResponse.json({ error: "receipt_number and amount are required" }, { status: 400 });
    }

    // Clean order_id - avoid NaN
    let cleanOrderId = null;
    if (order_id && order_id !== "") {
      const parsed = parseInt(order_id);
      if (!isNaN(parsed)) cleanOrderId = parsed;
    }

    // Clean amount
    const cleanAmount = parseFloat(amount);
    if (isNaN(cleanAmount)) {
      return NextResponse.json({ error: "Invalid amount" }, { status: 400 });
    }

    const { data, error } = await getSupabaseAdmin()
      .from("receipts")
      .insert([{
        order_id: cleanOrderId,
        receipt_number,
        amount: cleanAmount,
        payment_method: payment_method || null,
        customer_name: customer_name || null,
        items_summary: items_summary || null,
        notes: notes || null,
        issued_by_id: authUser.userId
      }])
      .select();

    if (error) {
      console.error("Supabase insert error details:", error);
      return NextResponse.json({ error: error.message, details: error.details, hint: error.hint }, { status: 500 });
    }
    
    return NextResponse.json(data?.[0] || {}, { status: 201 });
  } catch (err) {
    if (err?.name === "ApiAuthError") return apiAuthErrorResponse(err);
    console.error("POST /api/receipts catch error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
