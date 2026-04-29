import { supabase } from "@/lib/supabase";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    const { data, error } = await supabase
      .from("receipts")
      .select("*")
      .order("issued_date", { ascending: false });

    if (error) throw error;
    return NextResponse.json(data || []);
  } catch (err) {
    console.error("GET /api/receipts error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const { order_id, receipt_number, amount, payment_method, customer_name, items_summary, notes } = body;

    if (!receipt_number || !amount) {
      return NextResponse.json({ error: "receipt_number and amount are required" }, { status: 400 });
    }

    const { data, error } = await supabase
      .from("receipts")
      .insert([{
        order_id: order_id ? parseInt(order_id) : null,
        receipt_number,
        amount: parseFloat(amount),
        payment_method: payment_method || null,
        customer_name: customer_name || null,
        items_summary: items_summary || null,
        notes: notes || null
      }])
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json(data, { status: 201 });
  } catch (err) {
    console.error("POST /api/receipts error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
