"use server";

import { supabase } from "@/lib/supabase";
import { NextResponse } from "next/server";

export async function PATCH(request, { params }) {
  try {
    const body = await request.json();
    const { id } = await params;

    const { data, error } = await supabase
      .from("reservations")
      .update(body)
      .eq("reservation_id", id)
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
