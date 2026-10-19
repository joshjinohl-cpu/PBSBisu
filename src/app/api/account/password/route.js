import { compare, hash } from 'bcryptjs';
import { requireApiUser } from '@/lib/apiAuth';
import { getSupabaseAdmin } from '@/lib/supabaseAdmin';

export async function POST(request) {
  try {
    const user=await requireApiUser(request);
    const {currentPassword,newPassword}=await request.json();
    if(typeof currentPassword!=='string'||typeof newPassword!=='string'||newPassword.length<8||Buffer.byteLength(newPassword)>72) {
      return Response.json({error:'Use a password of at least 8 characters and at most 72 bytes.'},{status:400});
    }
    const db=getSupabaseAdmin();
    const {data,error}=await db.from('users').select('password').eq('user_id',user.userId).single();
    if(error) throw error;
    if(!data.password||!await compare(currentPassword,data.password)) return Response.json({error:'Current password is incorrect.'},{status:403});
    const {error:updateError}=await db.from('users').update({password:await hash(newPassword,12)}).eq('user_id',user.userId).eq('password',data.password);
    if(updateError) throw updateError;
    return Response.json({success:true});
  } catch(error) {return Response.json({error:error.message},{status:error.status||500});}
}
