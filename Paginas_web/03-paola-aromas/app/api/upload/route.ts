import { env } from 'cloudflare:workers';
import { getShopUser } from '../../shop-auth';
import { memberFor } from '../../shop-policy.mjs';
export const dynamic='force-dynamic';
export async function POST(request:Request){
  if(request.headers.get('origin')!==new URL(request.url).origin)return Response.json({error:'Origen no autorizado'},{status:403});
  const identity=await getShopUser();if(!identity)return Response.json({error:'Iniciá sesión'},{status:401});
  const row=await env.DB.prepare('SELECT body FROM shop_state WHERE id=?').bind('shop').first<{body:string}>();
  const member=row&&memberFor(JSON.parse(row.body),identity,(env as unknown as Record<string,string>).BOOTSTRAP_ADMIN_EMAIL);
  if(!member||(member.role!=='Administrador'&&!member.permissions.includes('Productos')))return Response.json({error:'Sin permiso para subir imágenes'},{status:403});
  const blob=await request.arrayBuffer();if(blob.byteLength>2000000)return Response.json({error:'La foto debe pesar menos de 2 MB'},{status:413});
  const bytes=new Uint8Array(blob);let contentType='';
  if(bytes[0]===255&&bytes[1]===216&&bytes[2]===255)contentType='image/jpeg';
  else if(bytes.slice(0,8).join(',')==='137,80,78,71,13,10,26,10')contentType='image/png';
  else if(new TextDecoder().decode(bytes.slice(0,4))==='RIFF'&&new TextDecoder().decode(bytes.slice(8,12))==='WEBP')contentType='image/webp';
  if(!contentType)return Response.json({error:'Usá una imagen JPEG, PNG o WebP válida'},{status:400});
  const key='product-'+crypto.randomUUID();await env.BUCKET.put(key,blob,{httpMetadata:{contentType}});
  return Response.json({url:'/api/images/'+key});
}
