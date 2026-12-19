import { env } from 'cloudflare:workers';
import { dayInArgentina } from './operations-policy.mjs';
export async function snapshot(){
  const [shop,orders,customers,preferences,cash,visits,clicks]=await env.DB.batch([
    env.DB.prepare('SELECT body,version FROM shop_state WHERE id=?').bind('shop'),
    env.DB.prepare('SELECT id,body,version FROM shop_orders'),
    env.DB.prepare('SELECT * FROM customer_accounts'),env.DB.prepare('SELECT * FROM customer_preferences'),
    env.DB.prepare('SELECT * FROM cash_closures'),env.DB.prepare('SELECT * FROM analytics_sessions'),env.DB.prepare('SELECT * FROM analytics_clicks')
  ]);
  const state=shop.results[0] as {body:string,version:number}|undefined;
  return {format:'paola-aromas-backup-v1',createdAt:new Date().toISOString(),state:state?JSON.parse(state.body):null,version:state?.version,orders:orders.results,customers:customers.results,preferences:preferences.results,cashClosures:cash.results,visits:visits.results,clicks:clicks.results};
}
export async function backupDaily(){try{
  const key='backups/daily-'+dayInArgentina()+'.json';await env.BUCKET.put(key,JSON.stringify(await snapshot()),{httpMetadata:{contentType:'application/json'},customMetadata:{createdAt:new Date().toISOString()}});
  const list=await env.BUCKET.list({prefix:'backups/daily-'});for(const item of list.objects.sort((a,b)=>b.key.localeCompare(a.key)).slice(30))await env.BUCKET.delete(item.key);
}catch{console.error('No se pudo guardar la copia diaria de la tienda');}}
