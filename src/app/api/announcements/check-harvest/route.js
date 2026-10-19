import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { requireApiUser } from "@/lib/apiAuth";
export async function GET(request) {
  try {
    const actor = await requireApiUser(request, ["admin", "staff"]);
    const {data,error}=await getSupabaseAdmin().rpc('initialize_harvest_stock',{p_actor:actor.userId});
    if(error) throw error;
    return Response.json({synced_count:data,synced_ids:[]});
  } catch(error) { return Response.json({error:error.message},{status:error.status||500}); }
}
