import { env } from 'cloudflare:workers';
import { shopAccess,json,sameOrigin,requirePermission } from '../../shop-store';
import { activeReservations,availableStock,applyReturn,cashSummary,dayInArgentina } from '../../operations-policy.mjs';
import { scopedState } from '../../shop-policy.mjs';
import { backupDaily,snapshot } from '../../backup-store';
export const dynamic='force-dynamic';
const admin=(m:any)=>{if(m?.role!=='Administrador')throw Error('Solo administradores pueden realizar esta operación');};
export async function GET(request:Request){try{
  const {member,state,version}=await shopAccess();if(!member)return json({error:'Sin acceso al panel'},403);
  const url=new URL(request.url),action=url.searchParams.get('action')||'alerts';
  if(action==='alerts'){requirePermission(member,'Ventas');const orders=await env.DB.prepare('SELECT body,version FROM shop_orders ORDER BY created_at DESC LIMIT 1000').all<any>();const list=orders.results.map(r=>({...JSON.parse(r.body),version:r.version}));return json({low:state.products.filter(p=>p.stock!==null&&availableStock(state,p.id)<=1).map(p=>({id:p.id,name:p.name,stock:p.stock,available:availableStock(state,p.id)})),pending:list.filter(o=>o.status==='Pendiente de pago').map(o=>({id:o.id,name:o.customer.name,total:o.total,expiresAt:o.expiresAt,paymentReceived:!!o.paymentReceived})),preparing:list.filter(o=>['Pagado','Preparando'].includes(o.status)).map(o=>({id:o.id,status:o.status})),reservations:activeReservations(state),refunds:(state.returns||[]).filter(r=>r.refundStatus==='Pendiente')});}
  if(action==='cash'){admin(member);const date=url.searchParams.get('date')||dayInArgentina(),summary=cashSummary(state,date),closures=await env.DB.prepare('SELECT body FROM cash_closures ORDER BY day DESC LIMIT 60').all<any>();return json({summary,version,closures:closures.results.map(r=>JSON.parse(r.body))});}
  if(action==='returns'){requirePermission(member,'Ventas');return json({returns:state.returns||[],sales:scopedState(state,member).sales.filter(s=>s.status==='Completada'&&(s.returnedQty||0)<s.qty)});}
  if(action==='backups'){admin(member);const result=await env.BUCKET.list({prefix:'backups/'});return json({backups:result.objects.map(o=>({key:o.key,date:o.uploaded,size:o.size})).sort((a,b)=>b.key.localeCompare(a.key))});}
  if(action==='backup-download'){admin(member);const key=url.searchParams.get('key');if(!key||!/^backups\/(?:daily-\d{4}-\d{2}-\d{2}|manual-[a-f0-9-]{36})\.json$/.test(key))return json({error:'Copia inválida'},400);const file=await env.BUCKET.get(key);if(!file)return json({error:'Copia no encontrada'},404);return new Response(file.body,{headers:{'Content-Type':'application/json','Content-Disposition':'attachment; filename="paola-aromas-backup.json"','Cache-Control':'no-store'}});}
  if(action==='export'){admin(member);return json(await snapshot());}
  return json({error:'Acción inválida'},400);
}catch(error){return json({error:error instanceof Error?error.message:'No se pudo completar la operación'},403)}}
export async function POST(request:Request){
  if(!sameOrigin(request))return json({error:'Origen no autorizado'},403);
  try{
    const {member,state,version}=await shopAccess();if(!member)return json({error:'Sin acceso al panel'},403);const raw=await request.text();if(raw.length>5000)return json({error:'Datos demasiado grandes'},413);const input=JSON.parse(raw);
    if(input.action==='backup'){admin(member);const key='backups/manual-'+crypto.randomUUID()+'.json';await env.BUCKET.put(key,JSON.stringify(await snapshot()),{httpMetadata:{contentType:'application/json'}});const files=await env.BUCKET.list({prefix:'backups/manual-'});for(const old of files.objects.sort((a,b)=>b.uploaded.getTime()-a.uploaded.getTime()).slice(20))await env.BUCKET.delete(old.key);return json({key});}
    if(input.action==='cash-close'){
      admin(member);if(input.date>dayInArgentina())throw Error('No se puede cerrar una fecha futura');if(input.version!==version)return json({error:'La tienda cambió. Revisá nuevamente el cierre.'},409);const summary=cashSummary(state,input.date);
      if(!Number.isFinite(input.opening)||input.opening<0||!Number.isFinite(input.cashCount)||input.cashCount<0||!Number.isFinite(input.cashExpenses)||input.cashExpenses<0||input.cashExpenses>summary.expense||String(input.note||'').length>1000)throw Error('Revisá fondo inicial, efectivo contado y gastos pagados en efectivo');
      const expected=Math.round((input.opening+summary.methods.Efectivo-summary.refunds.Efectivo-input.cashExpenses)*100)/100,record={id:crypto.randomUUID(),...summary,opening:input.opening,cashCount:input.cashCount,cashExpenses:input.cashExpenses,expected,difference:Math.round((input.cashCount-expected)*100)/100,note:String(input.note||''),actor:member.name,createdAt:new Date().toISOString(),version};
      const next={...state,audit:[{date:record.createdAt,user:member.name,action:'Cerró caja del '+input.date},...state.audit].slice(0,1000)},nonce=record.id;next.checkoutMutation=nonce;
      const result=await env.DB.batch([env.DB.prepare("UPDATE shop_state SET body=?,version=version+1 WHERE id=? AND version=? AND NOT EXISTS (SELECT 1 FROM cash_closures WHERE day=?)").bind(JSON.stringify(next),'shop',version,input.date),env.DB.prepare("INSERT INTO cash_closures (id,day,body,created_at) SELECT ?,?,?,? WHERE EXISTS (SELECT 1 FROM shop_state WHERE id=? AND json_extract(body,'$.checkoutMutation')=?) ON CONFLICT(day) DO NOTHING").bind(record.id,input.date,JSON.stringify(record),record.createdAt,'shop',nonce)]);
      if(!result[0].meta.changes||!result[1].meta.changes)return json({error:'La fecha ya está cerrada o la tienda cambió. Recargá.'},409);await backupDaily();return json({closure:record});
    }
    requirePermission(member,'Ventas');if(input.version!==version)return json({error:'La tienda cambió. Recargá antes de devolver.'},409);
    let next;if(input.action==='return'||input.action==='exchange'){next=applyReturn(state,input,member.name).shop;}
    else if(input.action==='refund-status'){next=structuredClone(state);const row=(next.returns||[]).find(r=>r.id===input.id);if(!row||row.creditApplied||!['Pendiente','Realizado','Sin reintegro'].includes(input.status))throw Error('Reintegro inválido');if(row.refundStatus==='Realizado'&&input.status!=='Realizado')throw Error('El reintegro ya está registrado como realizado');row.refundStatus=input.status;row.updatedAt=new Date().toISOString();if(input.status==='Realizado'&&!row.refundAt)row.refundAt=row.updatedAt;row.updatedBy=member.name;next.audit=[{date:row.updatedAt,user:member.name,action:'Actualizó reintegro de '+row.name+': '+input.status},...next.audit].slice(0,1000);}
    else throw Error('Acción inválida');
    const saved=await env.DB.prepare('UPDATE shop_state SET body=?,version=version+1 WHERE id=? AND version=?').bind(JSON.stringify(next),'shop',version).run();if(!saved.meta.changes)return json({error:'La tienda cambió mientras guardabas'},409);await backupDaily();return json({state:scopedState(next,member),version:version+1});
  }catch(error){return json({error:error instanceof Error?error.message:'No se pudo guardar'},400)}
}
