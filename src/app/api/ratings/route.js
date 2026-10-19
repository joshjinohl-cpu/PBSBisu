import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { requireApiUser } from "@/lib/apiAuth";
import { ratingPayload } from "@/lib/checkoutValidation.mjs";
import { lifecycleErrorStatus } from "@/lib/lifecycleValidation.mjs";
export const dynamic = 'force-dynamic';
export async function GET(request) {
  try {
    const privateView = new URL(request.url).searchParams.get('admin') === 'true';
    if (privateView) await requireApiUser(request, ['admin','staff']);
    const {data,error}=await getSupabaseAdmin().from('ratings')
      .select(privateView ? '*,users:user_id(user_id,fname,lname,email)' : 'id,stars,comment,created_at,users:user_id(fname,lname)')
      .order('created_at',{ascending:false});
    if(error) throw error;
    return Response.json(data || [],{headers:{'Cache-Control':'no-store'}});
  } catch(error) { return Response.json({error:error.message},{status:lifecycleErrorStatus(error)}); }
}
export async function POST(request) {
  try {
    const user=await requireApiUser(request);
    let payload;
    try { payload=ratingPayload(await request.json()); }
    catch(error) { return Response.json({error:error.message},{status:400}); }
    const {data,error}=await getSupabaseAdmin().rpc('submit_rating',{p_user:user.userId,...payload});
    if(error?.code==='23505') return Response.json({error:'You have already rated this transaction.'},{status:409});
    if(error) throw error;
    return Response.json(Array.isArray(data)?data[0]:data,{status:201});
  } catch(error) { return Response.json({error:error.message},{status:error.code==='42501'?403:lifecycleErrorStatus(error)}); }
}
