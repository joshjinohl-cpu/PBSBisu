import { requireApiUser } from "@/lib/apiAuth";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { NextResponse } from "next/server";
export const dynamic = 'force-dynamic';

const PAYMONGO_SECRET_KEY = process.env.PAYMONGO_SECRET_KEY || "sk_test_REPLACE_ME";

// POST /api/paymongo — Create a GCash checkout session via PayMongo
export async function POST(req) {
  try {
    const user = await requireApiUser(req);
    const body = await req.json();
    const { order_id } = body;
    if (!Number.isSafeInteger(order_id) || order_id < 1) return NextResponse.json({error:'Invalid order.'},{status:400});
    const {data:order,error:orderError}=await getSupabaseAdmin().from('orders').select('order_id,total_amount,payment_method_id,payment_status_type_id').eq('order_id',order_id).eq('user_id',user.userId).eq('is_deleted',false).maybeSingle();
    if(orderError) throw orderError;
    if(!order || order.payment_method_id!==3 || order.payment_status_type_id===15) return NextResponse.json({error:'Order is not eligible for payment.'},{status:403});
    const amount=Number(order.total_amount);
    const description='PBS Order '+order.order_id;
    const success_url=undefined,failed_url=undefined;

    const numAmount = parseFloat(amount || 0);
    const amountInCentavos = Math.round(numAmount * 100);

    if (!numAmount || amountInCentavos < 100) {
      return NextResponse.json(
        { error: "Amount must be at least ₱1.00 (100 centavos)." },
        { status: 400 }
      );
    }

    if (!PAYMONGO_SECRET_KEY || PAYMONGO_SECRET_KEY === "sk_test_REPLACE_ME") {
      return NextResponse.json(
        { error: "PayMongo secret key is not configured. Please add PAYMONGO_SECRET_KEY in your .env.local file." },
        { status: 400 }
      );
    }

    // Create a PayMongo Checkout Session
    const response = await fetch("https://api.paymongo.com/v1/checkout_sessions", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: `Basic ${Buffer.from(PAYMONGO_SECRET_KEY + ":").toString("base64")}`,
      },
      body: JSON.stringify({
        data: {
          attributes: {
            send_email_receipt: true,
            show_description: true,
            show_line_items: true,
            description: description || "PBS Order Payment",
            line_items: [
              {
                currency: "PHP",
                amount: amountInCentavos,
                name: description || "PBS Order",
                quantity: 1,
              },
            ],
            payment_method_types: ["gcash"],
            success_url: success_url || `${process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000"}/checkout/success?from=paymongo&order_id=${order_id}`,
            cancel_url: failed_url || `${process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000"}/checkout?payment_failed=true`,
            metadata: {
              order_id: String(order_id || ""),
            },
          },
        },
      }),
    });

    const result = await response.json();

    if (!response.ok) {
      console.error("PayMongo Error:", JSON.stringify(result));
      const errMsg = result?.errors?.[0]?.detail || "PayMongo request failed.";
      return NextResponse.json({ error: errMsg }, { status: response.status });
    }

    const checkoutUrl = result?.data?.attributes?.checkout_url;
    const sessionId = result?.data?.id;

    return NextResponse.json({
      checkout_url: checkoutUrl,
      session_id: sessionId,
    });
  } catch (err) {
    console.error("PayMongo API Error:", err);
    return NextResponse.json({ error: err.message }, { status: err.status || 500 });
  }
}
