import { env } from 'cloudflare:workers';
import { digest } from './shop-store';
export async function rateLimit(request:Request,scope:string,max:number,seconds=3600,extra=''){
  const slot=Math.floor(Date.now()/1000/seconds),ip=request.headers.get('cf-connecting-ip')||'local',key=await digest(`${scope}:${slot}:${ip}:${extra}`);
  const row=await env.DB.prepare('INSERT INTO request_limits (id,count,expires_at) VALUES (?,1,?) ON CONFLICT(id) DO UPDATE SET count=count+1 RETURNING count').bind(key,(slot+2)*seconds).first<{count:number}>();
  if(Math.random()<.01)await env.DB.prepare('DELETE FROM request_limits WHERE expires_at<?').bind(Math.floor(Date.now()/1000)).run();return (row?.count||0)<=max;
}
