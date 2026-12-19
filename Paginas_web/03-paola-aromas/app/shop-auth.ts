import { headers } from 'next/headers';
import { env } from 'cloudflare:workers';
import { cookieValue,verifyAuth } from './google-auth-policy.mjs';
export async function getShopUser(){
  const h=await headers(),token=cookieValue(h.get('cookie'),'paola_session');
  if(!token)return null;
  try{
    // Host-specific audience prevents replay between local, Sites and custom domain.
    const host=h.get('host')||'';
    const local=/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
    const origin=new URL((local?'http://':'https://')+host).origin;
    const secret=(env as unknown as Record<string,string>).GOOGLE_SESSION_SECRET;
    const p=await verifyAuth(token,secret,origin,'paola-session');
    if(typeof p.userId!=='string'||typeof p.email!=='string'||typeof p.googleSub!=='string')return null;
    return {userId:p.userId,email:p.email,displayName:typeof p.name==='string'?p.name:p.email,fullName:typeof p.name==='string'?p.name:null,provider:'google',authoritativeEmail:p.authoritativeEmail===true};
  }catch{return null;}
}
