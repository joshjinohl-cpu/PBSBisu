import { requireApiUser } from '@/lib/apiAuth';
import { authorizeData, scrubData } from '@/lib/dataAccess.mjs';

async function handle(request,{params}) {
  try {
    const {table}=await params;
    const user=request.headers.has('authorization')?await requireApiUser(request):null;
    const query=new URL(request.url).searchParams;
    const read=['GET','HEAD'].includes(request.method);
    const body=read||request.method==='DELETE'?null:await request.json();
    authorizeData(table,request.method,query,body,user);
    const key=process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY;
    if(!key) throw Object.assign(Error('Server credentials unavailable.'),{status:500});
    const headers={apikey:key,Authorization:`Bearer ${key}`,'Content-Type':'application/json'};
    for(const name of ['accept','prefer','range','range-unit']) {
      const value=request.headers.get(name); if(value) headers[name]=value;
    }
    const response=await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/${table}?${query}`,{
      method:request.method,headers,cache:'no-store',...(body===null?{}:{body:JSON.stringify(body)})
    });
    const outputHeaders={'Cache-Control':'no-store'};
    for(const name of ['content-type','content-range','preference-applied']) {
      const value=response.headers.get(name);if(value) outputHeaders[name]=value;
    }
    if(request.method==='HEAD'||response.status===204) return new Response(null,{status:response.status,headers:outputHeaders});
    const text=await response.text();
    return new Response(text?JSON.stringify(scrubData(JSON.parse(text))):null,{status:response.status,headers:outputHeaders});
  } catch(error) {
    return Response.json({message:error.message,code:'APP_ACCESS_DENIED'},{status:error.status||403});
  }
}
export const GET=handle,HEAD=handle,POST=handle,PATCH=handle,DELETE=handle;
