import { env } from 'cloudflare:workers';
import { quoteOrder } from '../../commerce-policy.mjs';
import { shopAccess,json,sameOrigin,digest,requirePermission,settingsEnv } from '../../shop-store';
import { loadOrder,updateOrder,visibleOrder } from '../../order-store';
import { activeReservations } from '../../operations-policy.mjs';
import { rateLimit } from '../../rate-limit';
import { backupDaily } from '../../backup-store';
export const dynamic='force-dynamic';
export async function GET(request:Request){try{
  const {identity,member,state}=await shopAccess(),url=new URL(request.url),id=url.searchParams.get('id');
  const decorate=(o:any)=>({...visibleOrder(o),returns:(state.returns||[]).filter(r=>r.orderId===o.id).map(({name,qty,refund,refundStatus,date,creditApplied})=>({name,qty,refund,refundStatus,date,creditApplied}))});
  const admin=member&&(member.role==='Administrador'||member.permissions.includes('Ventas'));
  if(id){const row=await loadOrder(id);if(!row)return json({error:'Pedido no encontrado'},404);
    const token=url.searchParams.get('token');const guest=token&&await digest(token)===row.order.tokenHash;
    if(!admin&&!(identity&&row.order.customerId===identity.userId)&&!guest)return json({error:'Sin acceso al pedido'},403);
    return json({order:decorate(row.order),version:row.version});}
  if(!admin&&!identity)return json({orders:[]});
  const query=admin?'SELECT body,version FROM shop_orders ORDER BY created_at DESC LIMIT 500':'SELECT body,version FROM shop_orders WHERE customer_id=? ORDER BY created_at DESC LIMIT 200';
  const statement=env.DB.prepare(query),rows=await (admin?statement:statement.bind(identity.userId)).all<{body:string,version:number}>();
  return json({orders:rows.results.map(row=>({...decorate(JSON.parse(row.body)),version:row.version}))});
}catch{return json({error:'No se pudieron cargar los pedidos'},503)}}
export async function POST(){return json({error:'La página funciona como catálogo. Consultá tu selección por WhatsApp.'},410);}
export async function PATCH(request:Request){
  if(!sameOrigin(request))return json({error:'Origen no autorizado'},403);
  try{const {member}=await shopAccess();requirePermission(member,'Ventas');const raw=await request.text();if(raw.length>4000)throw Error('Datos demasiado largos');const input=JSON.parse(raw);
    if(typeof input.id!=='string'||!Number.isInteger(input.version))throw Error('Pedido inválido');return json(await updateOrder(input.id,input,member.name,input.version));
  }catch(error){return json({error:error instanceof Error?error.message:'No se pudo actualizar el pedido'},400)}
}
