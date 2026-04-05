import { supabase } from "@/lib/supabase";
import { NextResponse } from "next/server";

// GET — Check and auto-sync stock for announcements where harvest date has arrived
export async function GET() {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Find active announcements with product_id and estimated_stock
    const { data: announcements, error } = await supabase
      .from("announcements")
      .select("announcement_id, product_id, estimated_stock, available_date")
      .eq("status", "active")
      .not("product_id", "is", null)
      .not("estimated_stock", "is", null);

    if (error) throw error;

    const synced = [];

    for (const ann of (announcements || [])) {
      const harvestDate = ann.available_date ? new Date(ann.available_date) : null;
      if (harvestDate) harvestDate.setHours(0, 0, 0, 0);

      if (harvestDate && harvestDate <= today) {
        // Check if product stock is currently 0 (meaning it hasn't been synced yet)
        const { data: product } = await supabase
          .from("products")
          .select("stock_quantity")
          .eq("product_id", ann.product_id)
          .single();

        // Only sync if product stock is 0 and estimated_stock > 0
        // This prevents re-syncing after orders have decremented the stock
        if (product && product.stock_quantity === 0 && Number(ann.estimated_stock) > 0) {
          await supabase
            .from("products")
            .update({ stock_quantity: Number(ann.estimated_stock) })
            .eq("product_id", ann.product_id);

          synced.push(ann.announcement_id);
        }
      }
    }

    return NextResponse.json({ synced_count: synced.length, synced_ids: synced });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
