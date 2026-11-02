const PUBLIC = new Set(['products','product_category','auxiliary_services','service_categories','announcements','announcement_types','courses','departments','year_levels','user_roles','status_types','payment_methods','settings']);
const PRIVATE = new Set(['users','student_profiles','faculty_profiles','orders','orders_details','reservations','service_inquiries','ratings','notifications','credits','cutoffs','school_years','receipts','inventory_log']);
const RELATIONS = {
  products:['product_category'], auxiliary_services:['service_categories'],
  announcements:['products','auxiliary_services','announcement_types','status_types'],
  users:['user_roles','student_profiles','faculty_profiles'],student_profiles:['courses','year_levels'],faculty_profiles:['departments'],
  orders:['users','status_types','payment_methods','orders_details'],orders_details:['products','orders'],
  reservations:['products','users','status_types'],service_inquiries:['users','auxiliary_services','status_types'],
  ratings:['users'],credits:['users','school_years'],receipts:['orders','payment_methods','users'],inventory_log:['products','users'],
};
const SENSITIVE = /^(password|otp|otp_code|verification_code|verification_token|reset_token|email_verification_token)$/i;
export function scrubData(value) {
  if(Array.isArray(value)) return value.map(scrubData);
  if(value && typeof value==='object') return Object.fromEntries(Object.entries(value).filter(([key])=>!SENSITIVE.test(key)).map(([key,v])=>[key,scrubData(v)]));
  return value;
}
function selection(value,table,depth=0) {
  if(depth>5) throw Error('Query is too deeply nested.');
  let level=0,start=0; const parts=[];
  for(let i=0;i<=value.length;i++) {
    if(value[i]==='(') level++;
    if(value[i]===')') level--;
    if(level<0) throw Error('Invalid selection.');
    if((value[i]===','&&level===0)||i===value.length) {parts.push(value.slice(start,i).trim());start=i+1;}
  }
  if(level!==0) throw Error('Invalid selection.');
  for(const part of parts) {
    const open=part.indexOf('(');
    const field=(open<0?part:part.slice(0,open)).split(':').at(-1).split('!')[0];
    if(!/^(\*|[a-z_][a-z0-9_]*)$/i.test(field)||SENSITIVE.test(field)) throw Error('Unsupported field.');
    if(open>=0) {
      if(!RELATIONS[table]?.includes(field)) throw Error('Unsupported relationship.');
      selection(part.slice(open+1,-1),field,depth+1);
    }
  }
}
export function authorizeData(table,method,params,body,user) {
  if(!PUBLIC.has(table)&&!PRIVATE.has(table)) throw Error('Unknown table.');
  const manager=['admin','staff'].includes(user?.role),read=['GET','HEAD'].includes(method);
  if(!user&&!PUBLIC.has(table)) throw Object.assign(Error('Authentication required.'),{status:401});
  selection(params.get('select')||'*',table);
  // Block filtering/ordering secrets, including aliases and JSON paths.
  for(const [key,value] of params) if(key!=='select' && /password|otp_code|verification_token|verification_code|reset_token/i.test(key+' '+value)) throw Error('Unsupported filter.');
  if(!manager) {
    // Customer query relationships cannot traverse to another customer's private rows.
    if(params.get('select')?.includes('(')) {
      const select=params.get('select');
      if(PUBLIC.has(table) && /\b(users|orders|orders_details|ratings|credits|receipts|inventory_log|notifications|reservations|service_inquiries)\b/.test(select)) throw Error('Private relationship denied.');
      if(table!=='orders_details' && /\borders\s*[!(]/.test(select)) throw Error('Private relationship denied.');
      if(/\b(users)[!:(]/.test(select)&&!['users','orders','reservations','service_inquiries','ratings','credits'].includes(table)) throw Error('Private relationship denied.');
    }
    if(['users','student_profiles','faculty_profiles','orders','reservations','service_inquiries','ratings','credits','notifications'].includes(table)) params.set('user_id',`eq.${user.userId}`);
    else if(table==='orders_details') {
      params.set('select',(params.get('select')||'*')+',access_owner:orders!inner(user_id)');
      params.set('access_owner.user_id',`eq.${user.userId}`);
    } else if(PRIVATE.has(table)) throw Error('Manager access required.');
    if(table==='products') {params.set('is_deleted','eq.false');params.set('is_active','eq.true');}
    if(['announcements','auxiliary_services'].includes(table)) params.set('is_deleted','eq.false');
    if(!read) {
      const rows=Array.isArray(body)?body:[body];
      let allowed=[];
      if(table==='users'&&method==='PATCH') allowed=['contact_number','address'];
      else if(table==='student_profiles'&&['POST','PATCH'].includes(method)) allowed=['user_id','student_id_number','course_id','year_level_id'];
      else if(table==='faculty_profiles'&&['POST','PATCH'].includes(method)) allowed=['user_id','department_id','employee_id'];
      else if(table==='departments'&&method==='POST'&&user?.role==='faculty') {
        allowed=['department_name'];
        if(rows.length!==1 || typeof rows[0]?.department_name!=='string' || !rows[0].department_name.trim() || rows[0].department_name.length>100) throw Error('Invalid department name.');
      }
      else if(table==='notifications'&&method==='PATCH') allowed=['is_read'];
      else if(['orders','service_inquiries'].includes(table)&&method==='PATCH') {
        allowed=['status_type_id']; params.set('status_type_id','in.(1,4)');
        if(rows.some(r=>r?.status_type_id!==9)) throw Error('Only pending transactions can be cancelled.');
      } else throw Error('Use the authorized action endpoint.');
      for(const row of rows) {
        if(!row||Object.keys(row).some(k=>!allowed.includes(k))) throw Error('Unsupported update.');
        if('user_id' in row&&Number(row.user_id)!==user.userId) throw Error('Cannot edit another profile.');
        if(method==='POST'&&['student_profiles','faculty_profiles'].includes(table)) row.user_id=user.userId;
      }
    }
  } else if(!read) {
    if(['reservations','orders_details','school_years'].includes(table)||(table==='orders'&&method==='POST')) throw Error('Use the authorized action endpoint.');
    if(['ratings','checkout_requests'].includes(table)) throw Error('Use the authorized action endpoint.');
    const rows=Array.isArray(body)?body:[body];
    if(table==='users') {
      if(method==='POST') throw Error('Use account registration.');
      if(rows.some(row=>row&&Object.keys(row).some(k=>SENSITIVE.test(k)))) throw Error('Use the password endpoint.');
      if(user.role!=='admin'&&(method==='DELETE'||rows.some(r=>r&&('user_role_id'in r||'role_id'in r)))) throw Error('Administrator access required.');
    }
    if(['user_roles','status_types','payment_methods'].includes(table)&&user.role!=='admin') throw Error('Administrator access required.');
  }
  return {params,body};
}
