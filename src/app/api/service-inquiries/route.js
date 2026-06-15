import { supabase } from "@/lib/supabase";
import { NextResponse } from "next/server";
// GET: All inquiries (for Admin)
const STATUS_MAP = {
  1: "pending", 2: "ready", 3: "rejected", 4: "pending", 5: "archived", 
  6: "accepted", 7: "active", 8: "processing", 9: "cancelled", 
  12: "checking", 13: "confirmed", 14: "completed", 15: "paid"
};
const CAT_MAP = { 1: "School Supplies", 2: "Binding", 3: "Others", 4: "Printing" };

export async function GET() {
  try {
    const { data, error } = await supabase
      .from("service_inquiries")
      .select(`
        *,
        users:user_id (fname, mname, lname, ext, email),
        auxiliary_services:service_id (name, service_category_id, price)
      `)
      .order("created_at", { ascending: false });

    if (error) throw error;
    
    const mapped = data.map(item => ({
      ...item,
      status: STATUS_MAP[item.status_type_id] || "pending",
      services: {
        ...item.auxiliary_services,
        category: CAT_MAP[item.auxiliary_services?.service_category_id] || "Others"
      },
      users: item.users ? { ...item.users, fullname: [item.users.fname, item.users.mname, item.users.lname, item.users.ext].filter(Boolean).join(" ") } : null
    }));
    return NextResponse.json(mapped);
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// POST: Create a new inquiry (for Customer)
export async function POST(request) {
  try {
    const body = await request.json();
    const { user_id, service_id, quantity, notes } = body;

    const { data, error } = await supabase
      .from("service_inquiries")
      .insert([
        { 
          user_id, 
          service_id, 
          quantity: parseInt(quantity) || 1, 
          notes,
          status_type_id: 1 // Replaces deprecated text column 'status'
        }
      ])
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json(data, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
