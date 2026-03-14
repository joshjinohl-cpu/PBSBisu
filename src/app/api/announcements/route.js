import { supabase } from "@/lib/supabase";
import { NextResponse } from "next/server";

export async function POST(request) {
  try {
    const body = await request.json();

    const { data, error } = await supabase
      .from("announcements")
      .insert([
        {
          title: body.title || null,
          message: body.message,
          announcement_type: body.announcement_type || "general",
          status: "active",
          product_id: body.product_id || null,
          available_date: body.available_date || null,
          estimated_stock: body.estimated_stock || null,
          max_reservation_limit: body.max_reservation_limit || null,
          preorder_deadline: body.preorder_deadline || null,
          is_reservation_enabled: body.is_reservation_enabled || false,
        },
      ])
      .select()
      .single();

    if (error) {
      console.error("Supabase Insert Error:", error);
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json(data, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function GET() {
  try {
    const { data, error } = await supabase
      .from("announcements")
      .select("*")
      .eq("status", "active")
      .order("created_at", { ascending: false });

    if (error) throw error;
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}