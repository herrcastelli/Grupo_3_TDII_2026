import { createRemoteJWKSet, jwtVerify, SignJWT } from 'jose';
export const DEFAULT_GOOGLE_CLIENT_ID='82316027401-ma7ipas6nudob57bg5j71p7nv0dea2gl.apps.googleusercontent.com';
const googleKeys=createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));
const encoder=new TextEncoder();
export function signingKey(secret){if(typeof secret!=='string'||secret.length<43)throw Error('El acceso con Google requiere configurar GOOGLE_SESSION_SECRET');return encoder.encode(secret);}
export async function verifyGoogleToken(token,clientId,nonce,keys=googleKeys){
  const {payload}=await jwtVerify(token,keys,{issuer:['https://accounts.google.com','accounts.google.com'],audience:clientId,algorithms:['RS256'],requiredClaims:['sub','exp','iat','email','nonce']});
  if(payload.nonce!==nonce||payload.email_verified!==true||typeof payload.email!=='string'||payload.email.length>200||typeof payload.sub!=='string'||payload.sub.length>200)throw Error('Identidad de Google inválida');
  return {googleSub:payload.sub,email:payload.email.toLowerCase(),name:typeof payload.name==='string'?payload.name.slice(0,100):payload.email,authoritativeEmail:payload.email.toLowerCase().endsWith('@gmail.com')||typeof payload.hd==='string'&&!!payload.hd};
}
export async function signAuth(payload,secret,origin,purpose,ttl){return new SignJWT(payload).setProtectedHeader({alg:'HS256'}).setIssuer(origin).setAudience(purpose).setIssuedAt().setExpirationTime(Math.floor(Date.now()/1000)+ttl).sign(signingKey(secret));}
export async function verifyAuth(token,secret,origin,purpose){const {payload}=await jwtVerify(token,signingKey(secret),{issuer:origin,audience:purpose,algorithms:['HS256'],requiredClaims:['iat','exp']});return payload;}
export function cookieValue(raw,name){return (raw||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(name+'='))?.slice(name.length+1)||'';}
export function cookie(name,value,origin,seconds){return `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${seconds}${origin.startsWith('https:')?'; Secure':''}`;}
