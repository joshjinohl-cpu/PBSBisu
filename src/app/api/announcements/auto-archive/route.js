import { supabase } from "@/lib/supabase";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    // Calculate the date 3 days ago from today
    const threeDaysAgo = new Date();
    threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);

    // Archive announcements that meet either condition:
    // 1. Status is "out_of_stock" (fully reserved)
    // 2. Available date has passed 3 days ago
    const { data, error } = await supabase
      .from("announcements")
      .update({ status: "archived" })
      .or(`status.eq.out_of_stock,available_date.lte.${threeDaysAgo.toISOString()}`)
      .neq("status", "archived")
      .select();

    if (error) throw error;

    return NextResponse.json({
      success: true,
      archived: data?.length || 0,
      message: `${data?.length || 0} announcement(s) have been archived.`
    });

  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}