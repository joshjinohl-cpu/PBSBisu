import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { requireApiUser } from "@/lib/apiAuth";
import { NextResponse } from "next/server";

export async function GET(request) {
  try {
    await requireApiUser(request, ["admin", "staff"]);
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("credits")
      .select("*, users(fname, mname, lname, ext), school_years(year_label)")
      .order("credit_date", { ascending: false });

    if (error) throw error;

    // Fetch all products to map product_name to product_id dynamically for editing compatibility
    const { data: allProducts } = await supabase
      .from("products")
      .select("product_id, product_name");
    
    const productMap = {};
    if (allProducts) {
      allProducts.forEach(p => {
        productMap[p.product_name.toLowerCase()] = p.product_id;
      });
    }

    // Compute fullname and product_id on each record
    const result = (data || []).map(c => ({
      ...c,
      product_id: c.product_name ? productMap[c.product_name.toLowerCase()] || "" : "",
      product_name: c.product_name || "Unknown Product",
      customer_name: c.users
        ? [c.users.fname, c.users.mname, c.users.lname, c.users.ext].filter(Boolean).join(" ")
        : "Unknown"
    }));

    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: err.status || 500 });
  }
}

export async function POST(request) {
  try {
    await requireApiUser(request, ["admin", "staff"]);
    const supabase = getSupabaseAdmin();
    const body = await request.json();
    const { user_id, order_id, credit_date, product_id, product_name, quantity, unit, unit_price, total_amount, notes, school_year_id } = body;

    if (!total_amount) {
      return NextResponse.json({ error: "total_amount is required" }, { status: 400 });
    }

    let finalProductName = product_name || null;
    if (product_id && !finalProductName) {
      const { data: prod } = await supabase
        .from("products")
        .select("product_name")
        .eq("product_id", parseInt(product_id))
        .single();
      if (prod) {
        finalProductName = prod.product_name;
      }
    }

    const { data, error } = await supabase
      .from("credits")
      .insert([{
        user_id: user_id ? parseInt(user_id) : null,
        order_id: order_id ? parseInt(order_id) : null,
        credit_date: credit_date || new Date().toISOString().split("T")[0],
        product_name: finalProductName,
        quantity: quantity ? parseFloat(quantity) : null,
        unit: unit || "kg",
        unit_price: unit_price ? parseFloat(unit_price) : null,
        total_amount: parseFloat(total_amount),
        amount_paid: 0,
        is_paid: false,
        notes: notes || null,
        school_year_id: school_year_id ? parseInt(school_year_id) : null
      }])
      .select("*, users(fname, mname, lname, ext), school_years(year_label)")
      .single();

    if (error) throw error;
    
    // Map response for frontend consistency
    const mapped = {
      ...data,
      product_name: data.product_name || "Unknown Product",
      customer_name: data.users
        ? [data.users.fname, data.users.mname, data.users.lname, data.users.ext].filter(Boolean).join(" ")
        : "Unknown"
    };
    return NextResponse.json(mapped, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: err.status || 500 });
  }
}
