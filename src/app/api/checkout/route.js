import { requireApiUser } from '@/lib/apiAuth';
import { getSupabaseAdmin } from '@/lib/supabaseAdmin';
import { checkoutPayload } from '@/lib/checkoutValidation.mjs';
import { lifecycleErrorStatus } from '@/lib/lifecycleValidation.mjs';

export async function POST(request) {
  try {
    const user=await requireApiUser(request);
    let body,payload;
    try { body=await request.json(); payload=checkoutPayload(body); }
    catch(error) { return Response.json({error:error.message},{status:400}); }
    if (user.role === 'student' && payload.payment_method === 'CREDIT') {
      return Response.json({ error: 'Student accounts cannot place orders on credit.' }, { status: 403 });
    }
    const {data,error}=await getSupabaseAdmin().rpc('checkout_order',{p_user:user.userId,p_request:body.request_id,p_payload:payload});
    if(error) throw error;
    return Response.json(Array.isArray(data)?data[0]:data,{status:201});
  } catch(error) {
    return Response.json({error:error.message},{status:lifecycleErrorStatus(error)});
  }
}
