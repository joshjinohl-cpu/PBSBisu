import { supabase } from "@/lib/supabase";
import { NextResponse } from "next/server";

// GET: Fetch all funds
export async function GET() {
  try {
    const { data, error } = await supabase
      .from("funds")
      .select("fund_id, fund_name, description, fund_type, amount, transaction_date, school_year_id, school_years(year_label)")
      .order("created_at", { ascending: false });

    if (error) throw error;
    return NextResponse.json(data || []);
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// POST: Create a new fund entry
export async function POST(request) {
  try {
    const body = await request.json();
    const { fund_name, description, type, amount, date, school_year_id, notes } = body;

    if (!fund_name) {
      return NextResponse.json({ error: "fund_name is required" }, { status: 400 });
    }

    const { data, error } = await supabase
      .from("funds")
      .insert([{
        fund_name,
        description: (description || notes) || null,
        fund_type: type || "income",
        amount: amount ? parseFloat(amount) : null,
        transaction_date: date || new Date().toISOString().split('T')[0],
        school_year_id: school_year_id ? parseInt(school_year_id) : null
      }])
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json(data, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
