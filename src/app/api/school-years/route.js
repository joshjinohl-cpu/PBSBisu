import { supabase } from "@/lib/supabase";
import { NextResponse } from "next/server";

// GET: Fetch all school years
export async function GET() {
  try {
    const { data, error } = await supabase
      .from("school_years")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) throw error;
    return NextResponse.json(data || []);
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// POST: Create a new school year
export async function POST(request) {
  try {
    const body = await request.json();
    const { year_label, start_date, end_date, is_active } = body;

    if (!year_label) {
      return NextResponse.json({ error: "year_label is required" }, { status: 400 });
    }

    // If marking as active, deactivate all others first
    if (is_active) {
      await supabase.from("school_years").update({ is_active: 0 }).neq("school_year_id", 0);
    }

    const { data, error } = await supabase
      .from("school_years")
      .insert([{ year_label, start_date: start_date || null, end_date: end_date || null, is_active: is_active ? 1 : 0 }])
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json(data, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
