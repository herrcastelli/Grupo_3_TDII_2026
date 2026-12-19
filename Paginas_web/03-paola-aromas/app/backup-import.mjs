import { scopedState,validateUpdate } from './shop-policy.mjs';
export function prepareCatalogImport(current,backup,member,identity){
  if(member?.role!=='Administrador')throw Error('Solo administradores pueden importar copias');
  if(backup?.format!=='paola-aromas-backup-v1'||!backup.state||typeof backup.createdAt!=='string'||!Number.isFinite(Date.parse(backup.createdAt)))throw Error('Seleccioná una copia JSON de Paola Aromas');
  const source=backup.state,input=scopedState(current,member);
  if(!Array.isArray(source.products)||!source.categories||!source.settings)throw Error('La copia no contiene un catálogo válido');
  input.products=structuredClone(source.products);input.categories=structuredClone(source.categories);input.settings=structuredClone(source.settings);
  const next=validateUpdate(current,input,member,identity);
  const ids=new Set(next.products.map(p=>p.id)),beforeIds=new Set(current.products.map(p=>p.id));
  const summary={date:backup.createdAt,products:next.products.length,added:next.products.filter(p=>!beforeIds.has(p.id)).length,removed:current.products.filter(p=>!ids.has(p.id)).length,changed:next.products.filter(p=>{const old=current.products.find(x=>x.id===p.id);return old&&JSON.stringify(old)!==JSON.stringify(p);}).length};
  next.audit=[{date:new Date().toISOString(),user:member.name,userId:member.id,action:'Importó productos, catálogos y configuración desde copia del '+backup.createdAt},...current.audit].slice(0,1000);
  return {next,summary};
}
