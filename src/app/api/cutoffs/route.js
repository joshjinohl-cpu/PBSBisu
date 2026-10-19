import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { requireApiUser } from "@/lib/apiAuth";
import { NextResponse } from "next/server";

export async function GET(request) {
  try {
    await requireApiUser(request, ["admin", "staff"]);
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("cutoffs")
      .select("*, school_years(year_label)")
      .order("start_date", { ascending: false });

    if (error) throw error;
    return NextResponse.json(data || []);
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: err.status || 500 });
  }
}

export async function POST(request) {
  try {
    await requireApiUser(request, ["admin", "staff"]);
    const supabase = getSupabaseAdmin();
    const body = await request.json();
    const { cutoff_name, start_date, end_date, school_year_id, notes, cutoff_time } = body;

    if (!cutoff_name || !start_date || !end_date) {
      return NextResponse.json({ error: "cutoff_name, start_date, and end_date are required" }, { status: 400 });
    }

    const { data, error } = await supabase
      .from("cutoffs")
      .insert([{
        cutoff_name,
        start_date,
        end_date,
        school_year_id: school_year_id ? parseInt(school_year_id) : null,
        notes: notes || null,
        cutoff_time: cutoff_time || "16:00:00",
        status: "open"
      }])
      .select("*, school_years(year_label)")
      .single();

    if (error) throw error;
    return NextResponse.json(data, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: err.status || 500 });
  }
}
