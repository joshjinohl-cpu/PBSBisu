import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { apiAuthErrorResponse, requireApiUser } from "@/lib/apiAuth";
import { NextResponse } from "next/server";
// GET: All inquiries (for Admin)

const MANAGERS = ["admin", "staff"];

export async function GET(request) {
  try {
    await requireApiUser(request, MANAGERS);
    const { data, error } = await getSupabaseAdmin()
      .from("service_inquiries")
      .select(`
        *,
        users:user_id (fname, mname, lname, ext, email),
        auxiliary_services:service_id (name, service_category_id, price, service_categories(category_name)),
        status_types:status_type_id (status_name)
      `)
      .order("created_at", { ascending: false });

    if (error) throw error;
    
    const mapped = data.map(item => ({
      ...item,
      status: item.status_types?.status_name || "pending",
      services: {
        ...item.auxiliary_services,
        category: item.auxiliary_services?.service_categories?.category_name || "Others"
      },
      users: item.users ? { ...item.users, fullname: [item.users.fname, item.users.mname, item.users.lname, item.users.ext].filter(Boolean).join(" ") } : null
    }));
    return NextResponse.json(mapped);
  } catch (err) {
    if (err?.name === "ApiAuthError") return apiAuthErrorResponse(err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// POST: Create a new inquiry (for Customer)
export async function POST(request) {
  try {
    const authUser = await requireApiUser(request);
    const body = await request.json();
    const { service_id, quantity, notes } = body;

    const { data, error } = await getSupabaseAdmin()
      .from("service_inquiries")
      .insert([
        { 
          user_id: authUser.userId,
          service_id, 
          quantity: parseInt(quantity) || 1, 
          notes,
          status_type_id: 1 // Defaults to 'pending'
        }
      ])
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json(data, { status: 201 });
  } catch (err) {
    if (err?.name === "ApiAuthError") return apiAuthErrorResponse(err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
