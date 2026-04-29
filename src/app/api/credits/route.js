import { supabase } from "@/lib/supabase";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    const { data, error } = await supabase
      .from("credits")
      .select("*, users(fname, mname, lname, ext), school_years(year_label)")
      .order("credit_date", { ascending: false });

    if (error) throw error;

    // Compute fullname on each record
    const result = (data || []).map(c => ({
      ...c,
      customer_name: c.users
        ? [c.users.fname, c.users.mname, c.users.lname, c.users.ext].filter(Boolean).join(" ")
        : "Unknown"
    }));

    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const { user_id, order_id, credit_date, product_name, quantity, unit, unit_price, total_amount, notes, school_year_id } = body;

    if (!total_amount) {
      return NextResponse.json({ error: "total_amount is required" }, { status: 400 });
    }

    const { data, error } = await supabase
      .from("credits")
      .insert([{
        user_id: user_id ? parseInt(user_id) : null,
        order_id: order_id ? parseInt(order_id) : null,
        credit_date: credit_date || new Date().toISOString().split("T")[0],
        product_name: product_name || null,
        quantity: quantity ? parseFloat(quantity) : null,
        unit: unit || "kg",
        unit_price: unit_price ? parseFloat(unit_price) : null,
        total_amount: parseFloat(total_amount),
        amount_paid: 0,
        is_paid: false,
        notes: notes || null,
        school_year_id: school_year_id ? parseInt(school_year_id) : null
      }])
      .select("*, users(fname, mname, lname, ext), school_years(year_label)")
      .single();

    if (error) throw error;
    return NextResponse.json(data, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
