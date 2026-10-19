import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { requireApiUser } from "@/lib/apiAuth";
import { NextResponse } from "next/server";

export async function GET(request) {
  try {
    await requireApiUser(request, ["admin", "staff"]);
    const supabase = getSupabaseAdmin();
    // Calculate the date 3 days ago from today
    const threeDaysAgo = new Date();
    threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);

    const { data: announcements, error: fetchErr } = await supabase
      .from("announcements")
      .select('announcement_id, available_date, products(stock_quantity)')
      .eq("is_deleted", false);

    if (fetchErr) throw fetchErr;

    const toArchiveIds = [];

    for (const ann of announcements) {
        let shouldArchive = false;
        
        // 1. Available date passed 3 days ago
        if (ann.available_date && new Date(ann.available_date) <= threeDaysAgo) {
            shouldArchive = true;
        }

        // 2. Product is out of stock
        if (ann.products && ann.products.stock_quantity <= 0) {
            shouldArchive = true;
        }

        if (shouldArchive) {
            toArchiveIds.push(ann.announcement_id);
        }
    }

    if (toArchiveIds.length > 0) {
        const { error: updateErr } = await supabase
            .from("announcements")
            .update({ is_deleted: true, deleted_at: new Date().toISOString() })
            .in("announcement_id", toArchiveIds);
            
        if (updateErr) throw updateErr;
    }

    return NextResponse.json({
      success: true,
      archived: toArchiveIds.length,
      message: `${toArchiveIds.length} announcement(s) have been archived.`
    });

  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: err.status || 500 });
  }
}