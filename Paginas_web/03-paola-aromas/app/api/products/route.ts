import { env } from 'cloudflare:workers';
import { shopAccess,json,sameOrigin,requirePermission } from '../../shop-store';
import { scopedState,validateUpdate } from '../../shop-policy.mjs';
import { backupDaily } from '../../backup-store';
export const dynamic='force-dynamic';
export async function POST(request:Request){
  if(!sameOrigin(request))return json({error:'Origen no autorizado'},403);
  try{
    const {state,version,member,identity}=await shopAccess();
    if(!member)return json({error:'Iniciá sesión con una cuenta autorizada'},403);
    requirePermission(member,'Productos');
    const raw=await request.text();if(raw.length>25000)return json({error:'Producto demasiado grande'},413);
    const {product,before}=JSON.parse(raw),visible=scopedState(state,member);
    if(!product||typeof product.id!=='string')throw Error('Producto inválido');
    const existing=visible.products.find(p=>p.id===product.id);
    if(before===null&&existing||before!==null&&(!existing||JSON.stringify(before)!==JSON.stringify(existing)))return json({error:'Este producto cambió desde que abriste el editor. Cerrá y volvé a abrirlo para revisar sus datos'},409);
    const input=structuredClone(visible),index=input.products.findIndex(p=>p.id===product.id);
    if(index<0)input.products.push(product);else input.products[index]=product;
    const updated=validateUpdate(state,input,member,identity);
    const saved=await env.DB.prepare('UPDATE shop_state SET body=?,version=version+1 WHERE id=? AND version=?').bind(JSON.stringify(updated),'shop',version).run();
    if(!saved.meta.changes)return json({error:'La tienda cambió mientras guardabas. Volvé a intentar'},409);
    await backupDaily();return json({state:scopedState(updated,member),version:version+1,product:scopedState(updated,member).products.find(p=>p.id===product.id)});
  }catch(error){return json({error:error instanceof Error?error.message:'No se pudo guardar el producto'},400);}
}
