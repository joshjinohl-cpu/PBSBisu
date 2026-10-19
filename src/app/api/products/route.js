import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { NextResponse } from "next/server";

export async function GET() {
  const { data, error } = await getSupabaseAdmin()
    .from("products")
    .select(`product_id, product_name, stock_quantity, price, image_url, unit,
      description, harvest_date, expiration_date, category_id, is_active, created_at,
      product_category(category_name)`)
    .eq("is_deleted", false)
    .eq("is_active", true)
    .order("product_name");

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}
