import { supabase } from "@/lib/supabase";
import { NextResponse } from "next/server";
const REV_STATUS_MAP = {
  "pending": 1, "processing": 8, "cancelled": 9, "completed": 14
};

export async function PATCH(request, { params }) {
  try {
    const { id } = await params;
    const body = await request.json();

    if (body.status) {
      body.status_type_id = REV_STATUS_MAP[body.status.toLowerCase()] || 1;
      delete body.status;
    }

    const { data, error } = await supabase
      .from("service_inquiries")
      .update(body)
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const { id } = await params;
    const { error } = await supabase
      .from("service_inquiries")
      .delete()
      .eq("id", id);

    if (error) throw error;
    return NextResponse.json({ message: "Inquiry deleted" });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
