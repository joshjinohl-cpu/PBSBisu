import { supabase } from "@/lib/supabase";
import { NextResponse } from "next/server";

export async function POST(req) {
  try {
    const body = await req.json();
    const { user_id, announcement_id, product_id, quantity, pickup_date } = body;

    // 1. Check announcement for limits and deadline
    const { data: announcement, error: annError } = await supabase
      .from("announcements")
      .select("max_reservation_limit, preorder_deadline, is_reservation_enabled")
      .eq("announcement_id", announcement_id)
      .single();

    if (annError || !announcement) {
      return NextResponse.json({ error: "Announcement not found." }, { status: 404 });
    }

    if (!announcement.is_reservation_enabled) {
      return NextResponse.json({ error: "Reservations are disabled for this announcement." }, { status: 400 });
    }

    // Check Pre-order Deadline
    if (announcement.preorder_deadline && new Date() > new Date(announcement.preorder_deadline)) {
      return NextResponse.json({ error: "Pre-order deadline has already passed." }, { status: 400 });
    }

    // Check Stock Limitation (Max Reservation Limit)
    if (announcement.max_reservation_limit) {
      const { data: countData, error: countError } = await supabase
        .from("reservations")
        .select("quantity")
        .eq("announcement_id", announcement_id);

      if (countError) throw countError;

      const totalReserved = (countData || []).reduce((sum, res) => sum + (res.quantity || 0), 0);
      
      if (totalReserved + quantity > announcement.max_reservation_limit) {
        return NextResponse.json({ 
          error: `Stock limit reached. Only ${announcement.max_reservation_limit - totalReserved} units remaining.` 
        }, { status: 400 });
      }
    }

    // 2. I-save ang reservation sa database
    const { data, error } = await supabase
      .from("reservations")
      .insert([{ 
        user_id, 
        announcement_id, 
        product_id, 
        quantity, 
        pickup_date,
        status: 'pending' 
      }])
      .select();

    if (error) throw error;

    // 2. Mag-insert ng notification para kay Admin
    await supabase.from("notifications").insert([{
      title: "New Reservation!",
      message: `May bagong reservation para sa harvest sa ${new Date(pickup_date).toLocaleDateString()}`,
      user_id: 1 // Palitan ito ng actual Admin ID mo
    }]);

    return NextResponse.json({ success: true, data }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}