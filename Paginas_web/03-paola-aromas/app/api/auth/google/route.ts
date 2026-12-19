import { env } from 'cloudflare:workers';
import { DEFAULT_GOOGLE_CLIENT_ID,signAuth,verifyAuth,verifyGoogleToken,cookie,cookieValue } from '../../../google-auth-policy.mjs';
import { rateLimit } from '../../../rate-limit';
import { backupDaily } from '../../../backup-store';
export const dynamic='force-dynamic';
const json=(body:unknown,status=200,extra={})=>Response.json(body,{status,headers:{'Cache-Control':'no-store',...extra}});
const config=()=>env as unknown as Record<string,string>;
export async function GET(request:Request){
  try{
    const origin=new URL(request.url).origin,nonce=crypto.randomUUID();
    const challenge=await signAuth({nonce},config().GOOGLE_SESSION_SECRET,origin,'paola-google-challenge',600);
    return json({clientId:config().GOOGLE_CLIENT_ID||DEFAULT_GOOGLE_CLIENT_ID,nonce},200,{'Set-Cookie':cookie('paola_google_challenge',challenge,origin,600)});
  }catch{return json({error:'El acceso con Google todavía no está configurado en este servidor.'},503);}
}
export async function POST(request:Request){
  const origin=new URL(request.url).origin;
  if(request.headers.get('origin')!==origin||!request.headers.get('content-type')?.startsWith('application/json'))return json({error:'Origen no autorizado'},403);
  try{
    if(!await rateLimit(request,'google-login',30,600))return json({error:'Demasiados intentos. Esperá unos minutos.'},429);
    const raw=await request.text();if(raw.length>16000)return json({error:'Credencial demasiado larga'},413);
    const body=JSON.parse(raw);if(typeof body.credential!=='string')return json({error:'Falta la credencial de Google'},400);
    const c=config(),challenge=await verifyAuth(cookieValue(request.headers.get('cookie'),'paola_google_challenge'),c.GOOGLE_SESSION_SECRET,origin,'paola-google-challenge');
    const identity=await verifyGoogleToken(body.credential,c.GOOGLE_CLIENT_ID||DEFAULT_GOOGLE_CLIENT_ID,challenge.nonce);
    let userId='google:'+identity.googleSub;
    // Link an existing identity only when Google is authoritative for its email.
    // No orders, favorites, administrator records or tables are rewritten.
    if(identity.authoritativeEmail){
      const rows=await env.DB.prepare('SELECT id FROM customer_accounts WHERE lower(email)=? LIMIT 2').bind(identity.email).all<{id:string}>();
      const shop=await env.DB.prepare('SELECT body FROM shop_state WHERE id=?').bind('shop').first<{body:string}>();
      const members=shop?JSON.parse(shop.body).users.filter((u:any)=>u.email?.toLowerCase()===identity.email&&u.accountId).map((u:any)=>u.accountId):[];
      const ids=[...new Set([...rows.results.map(r=>r.id),...members])];
      if(ids.length>1)return json({error:'Hay más de un perfil asociado a este correo. Contactá al administrador.'},409);
      if(ids.length===1)userId=ids[0] as string;
    }
    await env.DB.prepare('INSERT OR IGNORE INTO customer_accounts (id,email,name,created_at) VALUES (?,?,?,?)').bind(userId,identity.email,identity.name,new Date().toISOString()).run();
    const session=await signAuth({...identity,userId},c.GOOGLE_SESSION_SECRET,origin,'paola-session',86400);
    const response=json({ok:true});
    response.headers.append('Set-Cookie',cookie('paola_session',session,origin,86400));
    response.headers.append('Set-Cookie',cookie('paola_google_challenge','',origin,0));
    await backupDaily();
    return response;
  }catch{return json({error:'No pudimos validar el acceso con Google. Volvé a intentar.'},401);}
}
