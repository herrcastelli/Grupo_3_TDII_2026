import { env } from 'cloudflare:workers';
import seed from './shop-seed.json';
import { memberFor } from './shop-policy.mjs';
import { getShopUser } from './shop-auth';
import enrichment from './product-enrichment.json';
import homeCatalog from './home-catalog.json';
import { addHomeCatalog } from './home-catalog-policy.mjs';
export const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
export const settingsEnv=()=>env as unknown as Record<string,string>;
export async function loadShop(){
  await env.DB.prepare('INSERT OR IGNORE INTO shop_state (id,body,version) VALUES (?,?,1)').bind('shop',JSON.stringify(seed)).run();
  const row=await env.DB.prepare('SELECT body,version FROM shop_state WHERE id=?').bind('shop').first<{body:string,version:number}>();if(!row)throw Error('Tienda no disponible');
  const state=JSON.parse(row.body);
  const homeAdded=addHomeCatalog(state,homeCatalog);
  if(!state.catalogDetailsVersion){
    for(const product of state.products){const details=(enrichment as Record<string,any>)[product.id];if(!details)continue;
      if(!product.description||product.description.startsWith('Nombre identificado en la imagen.'))product.description=details.description;
      for(const key of ['families','notes','size','sourceUrl'])if(product[key]===undefined&&details[key]!==undefined)product[key]=details[key];
    }state.catalogDetailsVersion=1;
    const saved=await env.DB.prepare('UPDATE shop_state SET body=?,version=version+1 WHERE id=? AND version=?').bind(JSON.stringify(state),'shop',row.version).run();
    if(!saved.meta.changes)return loadShop();return {state,version:row.version+1};
  }
  if(homeAdded){
    const saved=await env.DB.prepare('UPDATE shop_state SET body=?,version=version+1 WHERE id=? AND version=?').bind(JSON.stringify(state),'shop',row.version).run();
    if(!saved.meta.changes)return loadShop();
    return {state,version:row.version+1};
  }
  return {state,version:row.version};
}
export async function shopAccess(){const shop=await loadShop(),identity=await getShopUser(),member=memberFor(shop.state,identity,settingsEnv().BOOTSTRAP_ADMIN_EMAIL);return {...shop,identity,member};}
export function requirePermission(member:any,permission:string){if(!member||(member.role!=='Administrador'&&!member.permissions.includes(permission)))throw Error('Sin permiso para esta operación');}
export const sameOrigin=(r:Request)=>r.headers.get('origin')===new URL(r.url).origin;
export async function digest(value:string){const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));return Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');}
