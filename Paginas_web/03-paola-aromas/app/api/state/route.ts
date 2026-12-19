import { env } from 'cloudflare:workers';
import { getShopUser } from '../../shop-auth';
import { loadShop as load,settingsEnv } from '../../shop-store';
import { memberFor, publicState, scopedState, validateUpdate } from '../../shop-policy.mjs';
import { backupDaily } from '../../backup-store';
export const dynamic='force-dynamic';
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
export async function GET(){try{
  const {state,version}=await load(),identity=await getShopUser();
  const member=memberFor(state,identity,(env as unknown as Record<string,string>).BOOTSTRAP_ADMIN_EMAIL);
  const visitor=identity?{name:identity.displayName,email:identity.email}:null;
  if(member)return json({state:scopedState(state,member),version,visitor,integrations:{mercadoPago:false},member:{id:member.id,name:member.name,role:member.role,permissions:member.permissions}});
  return json({state:publicState(state),version:null,member:null,visitor,integrations:{mercadoPago:false}});
}catch{return json({error:'No se pudo cargar la tienda. Intentá de nuevo.'},503)}}
export async function POST(request:Request){try{
  if(request.headers.get('origin')!==new URL(request.url).origin)return json({error:'Origen no autorizado'},403);
  const identity=await getShopUser();if(!identity)return json({error:'Iniciá sesión'},401);
  const {state:before,version}=await load();
  const member=memberFor(before,identity,(env as unknown as Record<string,string>).BOOTSTRAP_ADMIN_EMAIL);
  if(!member)return json({error:'Sin acceso al panel'},403);
  const raw=await request.text();if(raw.length>800000)return json({error:'Los datos son demasiado grandes. Las fotos deben subirse por separado.'},413);
  const body=JSON.parse(raw);if(body.version!==version)return json({error:'Otra persona modificó la tienda. Recargá para evitar sobrescribirla.'},409);
  const updated=validateUpdate(before,body.state,member,identity);
  const result=await env.DB.prepare('UPDATE shop_state SET body=?,version=version+1 WHERE id=? AND version=?').bind(JSON.stringify(updated),'shop',version).run();
  if(!result.meta.changes)return json({error:'La tienda cambió mientras guardabas. Recargá los datos.'},409);
  await backupDaily();
  return json({state:scopedState(updated,memberFor(updated,identity,(env as unknown as Record<string,string>).BOOTSTRAP_ADMIN_EMAIL)),version:version+1});
}catch(error){return json({error:error instanceof Error?error.message:'No se pudo guardar'},400)}}
