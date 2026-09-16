import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
export const dynamic = 'force-dynamic';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

// GET /api/ratings — Fetch all ratings with user info
export async function GET() {
  try {
    const { data, error } = await supabase
      .from("ratings")
      .select(`
        *,
        users:user_id (
          user_id,
          fname,
          lname,
          email
        )
      `)
      .order("created_at", { ascending: false });

    if (error) throw error;
    return NextResponse.json(data || []);
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// POST /api/ratings — Submit a new rating
export async function POST(req) {
  try {
    const body = await req.json();
    const { user_id, order_id, service_inquiry_id, stars, comment } = body;

    if (!user_id || !stars || stars < 1 || stars > 5) {
      return NextResponse.json(
        { error: "user_id and stars (1-5) are required." },
        { status: 400 }
      );
    }

    // Check if this order/inquiry was already rated by this user
    if (order_id) {
      const { data: existing } = await supabase
        .from("ratings")
        .select("id")
        .eq("user_id", user_id)
        .eq("order_id", order_id)
        .maybeSingle();

      if (existing) {
        return NextResponse.json(
          { error: "You have already rated this order." },
          { status: 409 }
        );
      }
    }

    const { data, error } = await supabase
      .from("ratings")
      .insert([{
        user_id,
        order_id: order_id || null,
        service_inquiry_id: service_inquiry_id || null,
        stars,
        comment: comment || ""
      }])
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json(data, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
