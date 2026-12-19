import { env } from 'cloudflare:workers';
import { shopAccess,json,sameOrigin,digest } from '../../../shop-store';
import { prepareCatalogImport } from '../../../backup-import.mjs';
import { snapshot,backupDaily } from '../../../backup-store';
export const dynamic='force-dynamic';
export async function POST(request:Request){
  if(!sameOrigin(request))return json({error:'Origen no autorizado'},403);
  try{
    const {state,version,member,identity}=await shopAccess();
    if(member?.role!=='Administrador')return json({error:'Solo administradores pueden importar copias'},403);
    const raw=await request.text();if(raw.length>1000000)return json({error:'La copia supera el límite de 1 MB'},413);
    const input=JSON.parse(raw),{next,summary}=prepareCatalogImport(state,input.backup,member,identity),hash=await digest(JSON.stringify(input.backup));
    if(input.action==='preview')return json({summary,version,hash});
    if(input.action!=='apply'||input.confirmation!=='IMPORTAR'||input.hash!==hash)throw Error('Revisá y confirmá la importación');
    if(input.version!==version)return json({error:'La tienda cambió. Revisá la copia nuevamente antes de importar'},409);
    const safetyKey='backups/manual-'+crypto.randomUUID()+'.json';
    await env.BUCKET.put(safetyKey,JSON.stringify(await snapshot()),{httpMetadata:{contentType:'application/json'}});
    const saved=await env.DB.prepare('UPDATE shop_state SET body=?,version=version+1 WHERE id=? AND version=?').bind(JSON.stringify(next),'shop',version).run();
    if(!saved.meta.changes)return json({error:'La tienda cambió mientras importabas. No se reemplazaron datos'},409);
    const files=await env.BUCKET.list({prefix:'backups/manual-'});
    for(const old of files.objects.sort((a,b)=>b.uploaded.getTime()-a.uploaded.getTime()).slice(20))await env.BUCKET.delete(old.key);
    await backupDaily();return json({ok:true,summary,safetyKey});
  }catch(error){return json({error:error instanceof Error?error.message:'No se pudo importar la copia'},400);}
}
