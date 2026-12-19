import { env } from 'cloudflare:workers';
import { shopAccess,json } from '../../shop-store';
export const dynamic='force-dynamic';
export async function GET(){try{const {member}=await shopAccess();if(member?.role!=='Administrador')return json({error:'Acceso exclusivo de administradores'},403);
  const rows=await env.DB.prepare('SELECT name,email,created_at AS createdAt FROM customer_accounts ORDER BY created_at DESC LIMIT 1000').all();
  const total=await env.DB.prepare('SELECT COUNT(*) AS total FROM customer_accounts').first();return json({customers:rows.results,total});
}catch{return json({error:'No se pudieron cargar los clientes'},503)}}
