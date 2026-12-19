import { env } from 'cloudflare:workers';
import { advanceOrder } from './commerce-policy.mjs';
import { loadShop } from './shop-store';
import { backupDaily } from './backup-store';
export async function loadOrder(id:string){const row=await env.DB.prepare('SELECT body,version FROM shop_orders WHERE id=?').bind(id).first<{body:string,version:number}>();return row?{order:JSON.parse(row.body),version:row.version}:null;}
export function visibleOrder(order:any){const {tokenHash,customerId,paymentId,...visible}=order;return {...visible,reservationExpired:order.status==='Pendiente de pago'&&!!order.expiresAt&&Date.parse(order.expiresAt)<=Date.now()};}
export async function updateOrder(id:string,input:any,actor:string,expectedVersion?:number){
  const loaded=await loadOrder(id);if(!loaded)throw Error('Pedido no encontrado');
  if(expectedVersion!==undefined&&loaded.version!==expectedVersion)throw Error('El pedido cambió. Recargá los datos');
  const {state,version}=await loadShop();const changed=advanceOrder(state,loaded.order,input,actor),nonce=crypto.randomUUID();
  const result=await env.DB.batch([
    env.DB.prepare('UPDATE shop_orders SET body=?,version=version+1,mutation_id=? WHERE id=? AND version=? AND EXISTS (SELECT 1 FROM shop_state WHERE id=? AND version=?)').bind(JSON.stringify(changed.order),nonce,id,loaded.version,'shop',version),
    env.DB.prepare('UPDATE shop_state SET body=?,version=version+1 WHERE id=? AND version=? AND EXISTS (SELECT 1 FROM shop_orders WHERE id=? AND mutation_id=?)').bind(JSON.stringify(changed.shop),'shop',version,id,nonce)
  ]);
  if(!result[0].meta.changes||!result[1].meta.changes)throw Error('La tienda cambió mientras guardabas. Recargá antes de reintentar');
  await backupDaily();return {order:visibleOrder(changed.order),version:loaded.version+1};
}
