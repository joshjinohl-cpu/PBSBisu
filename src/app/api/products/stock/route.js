import { apiAuthErrorResponse, requireApiUser } from "@/lib/apiAuth";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

export async function POST(request) {
  try {
    const actor = await requireApiUser(request, ["admin", "staff"]);
    const body = await request.json();
    const productId = Number(body.product_id);
    const quantity = Number(body.quantity);

    if (!Number.isSafeInteger(productId) || productId <= 0 || !Number.isSafeInteger(quantity) || quantity <= 0) {
      return Response.json({ error: "Choose a product and enter a positive whole-number quantity." }, { status: 400 });
    }

    const { data, error } = await getSupabaseAdmin().rpc("add_product_stock", {
      p_product_id: productId,
      p_quantity: quantity,
      p_actor: actor.userId,
    });
    if (error) {
      console.error("Stock adjustment failed:", error.message);
      return Response.json({ error: error.message || "Unable to add stock." }, { status: 400 });
    }

    return Response.json(data?.[0] || null);
  } catch (error) {
    if (error?.name === "ApiAuthError") return apiAuthErrorResponse(error);
    console.error("Stock adjustment error:", error);
    return Response.json({ error: "Unable to add stock." }, { status: 500 });
  }
}
