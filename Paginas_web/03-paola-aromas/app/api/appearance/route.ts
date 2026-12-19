import { env } from 'cloudflare:workers';
import { json, sameOrigin, shopAccess } from '../../shop-store';
import { scopedState } from '../../shop-policy.mjs';
import { socialUrl } from '../../social-policy.mjs';
export const dynamic='force-dynamic';

// Updates only the existing storefront settings object, never products or orders.
export async function POST(request:Request){
  try{
    if(!sameOrigin(request))return json({error:'Origen no autorizado'},403);
    const {state,version,member}=await shopAccess();
    if(!member||member.role!=='Administrador')return json({error:'Solo los administradores pueden editar la portada'},403);
    const raw=await request.text();if(raw.length>10000)return json({error:'Selección demasiado grande'},413);
    const input=JSON.parse(raw);
    if(input.version!==version)return json({error:'La tienda cambió. Recargá la configuración antes de guardar.'},409);
    let patch;
    if(input.action==='social'){
      patch={instagram:socialUrl(input.instagram,'Instagram'),facebook:socialUrl(input.facebook,'Facebook')};
    }else{
      const ids=input.heroProducts;
      if(!Array.isArray(ids)||ids.length<5||ids.length>12||new Set(ids).size!==ids.length||ids.some(id=>typeof id!=='string'||!state.products.some((p:any)=>p.id===id&&p.image)))return json({error:'Elegí entre 5 y 12 productos distintos con fotografía'},400);
      patch={heroProducts:ids};
    }
    const updated={...state,settings:{...state.settings,...patch}};
    const saved=await env.DB.prepare('UPDATE shop_state SET body=?,version=version+1 WHERE id=? AND version=?').bind(JSON.stringify(updated),'shop',version).run();
    if(!saved.meta.changes)return json({error:'Otra persona modificó la tienda. Recargá antes de guardar.'},409);
    return json({state:scopedState(updated,member),version:version+1});
  }catch(error){return json({error:error instanceof Error?error.message:'No se pudo guardar la portada'},400)}
}
