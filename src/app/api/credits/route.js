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

    // Credits created before unit_price was captured can display the linked
    // product's current inventory price as a fallback. Keep the stored value
    // untouched so this does not rewrite transaction history.
    const { data: allProducts } = await supabase
      .from("products")
      .select("product_id, product_name, price, unit");
    
    const normalizeProductName = (name) => String(name || "")
      .trim()
      .replace(/\s+x\s*\d+(?:\.\d+)?$/i, "")
      .trim()
      .toLowerCase();
    const productMap = {};
    if (allProducts) {
      allProducts.forEach(p => {
        productMap[normalizeProductName(p.product_name)] = p;
      });
    }

    // Compute fullname and product_id on each record
    const result = (data || []).map(c => {
      const linkedProduct = c.product_name ? productMap[normalizeProductName(c.product_name)] : null;
      return {
        ...c,
        product_id: linkedProduct?.product_id || "",
        // Legacy records may have NULL unit_price. The UI then shows the
        // current inventory price without changing the saved credit row.
        unit_price: c.unit_price ?? linkedProduct?.price ?? null,
        unit: c.unit || linkedProduct?.unit || "kg",
        product_name: c.product_name || "Unknown Product",
        customer_name: c.users
          ? [c.users.fname, c.users.mname, c.users.lname, c.users.ext].filter(Boolean).join(" ")
          : "Unknown"
      };
    });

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
    let linkedProduct = null;
    if (product_id) {
      const { data: prod, error: productError } = await supabase
        .from("products")
        .select("product_name, price, unit")
        .eq("product_id", parseInt(product_id))
        .single();
      if (productError) throw productError;
      linkedProduct = prod;
      if (prod) {
        finalProductName = finalProductName || prod.product_name;
      }
    }

    const finalUnitPrice = unit_price !== undefined && unit_price !== null && unit_price !== ""
      ? parseFloat(unit_price)
      : linkedProduct?.price ?? null;

    const { data, error } = await supabase
      .from("credits")
      .insert([{
        user_id: user_id ? parseInt(user_id) : null,
        order_id: order_id ? parseInt(order_id) : null,
        credit_date: credit_date || new Date().toISOString().split("T")[0],
        product_name: finalProductName,
        quantity: quantity ? parseFloat(quantity) : null,
        unit: unit || linkedProduct?.unit || "kg",
        unit_price: finalUnitPrice,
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
