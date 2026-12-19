import { env } from 'cloudflare:workers';
import { shopAccess,json,sameOrigin,digest } from '../../shop-store';
import { dayInArgentina } from '../../operations-policy.mjs';
import { rateLimit } from '../../rate-limit';
export const dynamic='force-dynamic';
export async function GET(request:Request){try{
  const {member,state}=await shopAccess();if(member?.role!=='Administrador')return json({error:'Solo administradores pueden ver estadísticas de visitantes'},403);
  const days=Number(new URL(request.url).searchParams.get('days')||30);if(![7,30,90].includes(days))return json({error:'Período inválido'},400);
  const start=Date.now()-days*86400000;
  const [totals,daily,clicks,online]=await Promise.all([
    env.DB.prepare('SELECT count(*) AS visits,count(DISTINCT visitor_hash) AS visitors FROM analytics_sessions WHERE started_at>=?').bind(start).first(),
    env.DB.prepare('SELECT day,count(*) AS visits,count(DISTINCT visitor_hash) AS visitors FROM analytics_sessions WHERE started_at>=? GROUP BY day ORDER BY day').bind(start).all(),
    env.DB.prepare('SELECT product,sum(count) AS clicks,count(DISTINCT session_id) AS sessions FROM analytics_clicks WHERE last_click>=? GROUP BY product ORDER BY clicks DESC LIMIT 100').bind(start).all<any>(),
    env.DB.prepare('SELECT count(DISTINCT visitor_hash) AS online FROM analytics_sessions WHERE last_seen>=?').bind(Date.now()-5*60000).first()
  ]);
  return json({days,totals,online,daily:daily.results,products:clicks.results.map(c=>({...c,name:state.products.find(p=>p.id===c.product)?.name||'Producto retirado del catálogo'})),note:'Navegadores únicos aproximados. Una visita agrupa hasta 30 minutos de actividad. Activos: últimos 5 minutos. Se excluye al personal. No identifica personas; puede incluir robots.'});
}catch{return json({error:'No se pudieron cargar las estadísticas'},503)}}
export async function POST(request:Request){
  if(!sameOrigin(request))return json({error:'Origen no autorizado'},403);
  try{
    const raw=await request.text();if(raw.length>1000)return json({error:'Evento demasiado grande'},413);const input=JSON.parse(raw),{member,state}=await shopAccess();
    if(member)return json({ignored:true});if(!['visit','ping','product'].includes(input.event))return json({error:'Evento inválido'},400);
    if(input.event==='product'&&!state.products.some(p=>p.id===input.product))return json({error:'Producto inválido'},400);
    if(!await rateLimit(request,'analytics',2000))return json({error:'Demasiados eventos'},429);
    const cookie=(request.headers.get('cookie')||'').split(';').map(s=>s.trim()).find(s=>s.startsWith('paola-visitor='))?.slice(14);
    const visitor=cookie&&/^[a-f0-9-]{36}$/.test(cookie)?cookie:crypto.randomUUID(),visitorHash=await digest(visitor),now=Date.now(),day=dayInArgentina();
    let row=await env.DB.prepare('SELECT id FROM analytics_sessions WHERE visitor_hash=? AND last_seen>=? ORDER BY last_seen DESC LIMIT 1').bind(visitorHash,now-30*60000).first<{id:string}>();
    if(!row){row={id:crypto.randomUUID()};await env.DB.prepare('INSERT INTO analytics_sessions (id,visitor_hash,started_at,last_seen,day) VALUES (?,?,?,?,?)').bind(row.id,visitorHash,now,now,day).run();}else await env.DB.prepare('UPDATE analytics_sessions SET last_seen=? WHERE id=?').bind(now,row.id).run();
    if(input.event==='product')await env.DB.prepare('INSERT INTO analytics_clicks (id,session_id,product,day,count,last_click) VALUES (?,?,?,?,1,?) ON CONFLICT(id) DO UPDATE SET count=count+1,last_click=excluded.last_click WHERE analytics_clicks.last_click<?').bind(row.id+'-'+input.product,row.id,input.product,day,now,now-30000).run();
    if(Math.random()<.02)await env.DB.batch([env.DB.prepare('DELETE FROM analytics_sessions WHERE last_seen<?').bind(now-90*86400000),env.DB.prepare('DELETE FROM analytics_clicks WHERE last_click<?').bind(now-90*86400000)]);
    return Response.json({recorded:true},{headers:{'Cache-Control':'no-store','Set-Cookie':`paola-visitor=${visitor}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000${new URL(request.url).protocol==='https:'?'; Secure':''}`}});
  }catch{return json({error:'No se pudo registrar el evento'},503)}
}
