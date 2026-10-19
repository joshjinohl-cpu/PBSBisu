import { requireApiUser } from "@/lib/apiAuth";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

export async function DELETE(request, { params }) {
  try {
    await requireApiUser(request, ["admin"]);
    const supabase = getSupabaseAdmin();

    const { id } = await params;
    const userId = Number(id);
    if (!Number.isInteger(userId) || userId <= 0) {
      return Response.json({ error: "Invalid customer ID." }, { status: 400 });
    }

    const { data: customer, error: customerError } = await supabase
      .from("users")
      .select("user_id, status, user_roles!inner(role_name)")
      .eq("user_id", userId)
      .single();

    if (customerError || !customer) return Response.json({ error: "Customer not found." }, { status: 404 });
    if (customer.status !== "rejected") {
      return Response.json({ error: "Only rejected accounts can be permanently deleted." }, { status: 409 });
    }
    if (["admin", "staff"].includes(customer.user_roles?.role_name?.toLowerCase())) {
      return Response.json({ error: "Staff and administrator accounts cannot be deleted here." }, { status: 403 });
    }

    const { error: deleteError } = await supabase.from("users").delete().eq("user_id", userId);
    if (deleteError) {
      console.error("Permanent customer deletion failed:", deleteError);
      return Response.json({ error: "Could not delete this account and its related records. Check the database migration and dependent foreign keys." }, { status: 409 });
    }

    return Response.json({ success: true });
  } catch (error) {
    if (error.status) return Response.json({error:error.message},{status:error.status});
    console.error("Permanent customer deletion failed:", error);
    return Response.json({ error: "Unexpected error while deleting customer." }, { status: 500 });
  }
}
