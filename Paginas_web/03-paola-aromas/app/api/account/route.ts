import { env } from 'cloudflare:workers';
import { getShopUser } from '../../shop-auth';
import { backupDaily } from '../../backup-store';
export const dynamic='force-dynamic';
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
export async function GET(){
  const user=await getShopUser();if(!user)return json({profile:null});
  try{const profile=await env.DB.prepare('SELECT name,email,created_at AS createdAt FROM customer_accounts WHERE id=?').bind(user.userId).first();const row=await env.DB.prepare('SELECT body FROM customer_preferences WHERE id=?').bind(user.userId).first<{body:string}>();return json({profile,favorites:row?JSON.parse(row.body).favorites:[]});}
  catch{return json({error:'No se pudo cargar tu cuenta'},503)}
}
export async function POST(request:Request){
  if(request.headers.get('origin')!==new URL(request.url).origin)return json({error:'Origen no autorizado'},403);
  const user=await getShopUser();if(!user)return json({error:'Iniciá sesión antes de registrarte'},401);
  try{
    const raw=await request.text();if(raw.length>30000)return json({error:'Datos demasiado largos'},413);
    const body=JSON.parse(raw),name=typeof body.name==='string'?body.name.trim():'';
    if(body.action==='favorites'){
      const profile=await env.DB.prepare('SELECT id FROM customer_accounts WHERE id=?').bind(user.userId).first();if(!profile)return json({error:'Creá tu perfil de cliente para sincronizar favoritos'},403);
      if(!Array.isArray(body.favorites)||body.favorites.length>500||body.favorites.some((x:any)=>typeof x!=='string'||x.length>100))return json({error:'Favoritos inválidos'},400);
      await env.DB.prepare('INSERT INTO customer_preferences (id,body) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body').bind(user.userId,JSON.stringify({favorites:[...new Set(body.favorites)]})).run();await backupDaily();return GET();
    }
    if(!name||name.length>100)return json({error:'Ingresá un nombre de hasta 100 caracteres'},400);
    // Identity and permissions are never accepted from browser input.
    await env.DB.prepare('INSERT INTO customer_accounts (id,email,name,created_at) VALUES (?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,email=excluded.email').bind(user.userId,user.email,name,new Date().toISOString()).run();
    await backupDaily();
    return GET();
  }catch{return json({error:'No se pudo guardar tu cuenta. Intentá de nuevo.'},400)}
}
