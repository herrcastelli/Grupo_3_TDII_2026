import { socialUrl } from './social-policy.mjs';
import { priceFor,validatePromotion } from './commerce-policy.mjs';
import { availableStock,reservedUnits } from './operations-policy.mjs';
const perms=['Productos','Ventas','Gastos','Configuración'];
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const fail=m=>{throw new Error(m)};
const amount=(v,nullable=false)=>nullable&&v===null||typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=1e10;
export function memberFor(state,identity,ownerEmail){
  if(!identity?.userId||!identity?.email)return null;
  if(identity.provider==='google'&&!identity.authoritativeEmail)return null;
  const email=identity.email.toLowerCase();
  if(ownerEmail&&email===ownerEmail.toLowerCase())return state.users.find(u=>u.id==='owner');
  return state.users.find(u=>u.active&&((u.accountId&&u.accountId===identity.userId)||(!u.accountId&&u.email&&u.email.toLowerCase()===email)))||null;
}
export function publicState(s){return {products:s.products.map(({cost,...p})=>({...p,stock:availableStock(s,p.id),effectivePrice:priceFor(p)})),bundles:(s.bundles||[]).filter(b=>b.active),categories:s.categories,settings:{phone:s.settings.phone,shipping:s.settings.shipping,address:s.settings.address,hours:s.settings.hours,about:s.settings.about,transfer:s.settings.transfer||'',giftEnabled:!!s.settings.giftEnabled,giftPrice:s.settings.giftPrice||0,policies:s.settings.policies||{},heroProducts:s.settings.heroProducts||[],instagram:s.settings.instagram??'https://www.instagram.com/paolaaroma1/',facebook:s.settings.facebook||''},users:[],sales:[],expenses:[],coupons:[],reviews:[],audit:[],favorites:[],catalogImported:true};}
export function scopedState(s,m){
  if(!m)return publicState(s);const copy=structuredClone(s);copy.favorites=[];
  copy.users=copy.users.map(({accountId,...u})=>u);
  if(m.role!=='Administrador'){
    copy.users=[copy.users.find(u=>u.id===m.id)];
    if(!m.permissions.includes('Gastos')){copy.products.forEach(p=>p.cost=null);copy.sales.forEach(s=>s.cost=0);copy.expenses=[];}
    if(!m.permissions.includes('Ventas')){copy.sales=[];copy.returns=[];copy.reservations=[];copy.orderCharges=[];}
    if(!m.permissions.includes('Configuración'))copy.settings={...publicState(s).settings,email:''};
    copy.audit=copy.audit.filter(a=>a.user===m.name);
  }return copy;
}
export function validateUpdate(before,input,member,identity){
  if(!input||typeof input!=='object')fail('Datos inválidos');
  const admin=member.role==='Administrador',can=p=>admin||member.permissions.includes(p);
  const visible=scopedState(before,member),next=structuredClone(before);
  for(const [key,perm] of [['products','Productos'],['sales','Ventas'],['expenses','Gastos'],['categories','Configuración'],['settings','Configuración']]){
    if(!same(input[key],visible[key])){
      if(!can(perm)&&!(key==='products'&&can('Ventas')))fail('Sin permiso para modificar '+key);
      next[key]=structuredClone(input[key]);
    }
  }
  if(!Array.isArray(next.products)||next.products.length>5000||!Array.isArray(next.sales)||!Array.isArray(next.expenses))fail('Listado inválido');
  if(!admin&&!can('Gastos'))next.products=next.products.map(p=>({...p,cost:before.products.find(x=>x.id===p.id)?.cost??null}));
  const ids=new Set(),codes=new Set();
  for(const p of next.products){
    if(typeof p.id!=='string'||! /^[a-zA-Z0-9_-]{1,100}$/.test(p.id)||ids.has(p.id))fail('Identificador de producto inválido o repetido');ids.add(p.id);
    if(typeof p.name!=='string'||!p.name.trim()||p.name.length>200)fail('Nombre de producto inválido');
    if(!amount(p.price,true)||!amount(p.cost,true)||!(p.stock===null||Number.isInteger(p.stock)&&p.stock>=0&&p.stock<=1000000))fail('Precio, costo o stock inválido');
    if(typeof p.code!=='string'||p.code.length>100||p.code&&codes.has(p.code))fail('Código inválido o repetido');if(p.code)codes.add(p.code);
    if(p.image&&!/^(?:\/?assets\/(?:home\/)?[a-zA-Z0-9_-][a-zA-Z0-9_.-]*|\/api\/images\/product-[a-f0-9-]{36})$/.test(p.image))fail('Foto inválida: usá la carga de imágenes');
    if(!Array.isArray(p.categories)||!p.categories.length||p.categories.some(c=>!['Perfumes','Regalería','Decoración'].includes(c))||!Array.isArray(p.subs)||p.subs.some(s=>typeof s!=='string'||s.length>100))fail('Categorías inválidas');
    if(p.description&&String(p.description).length>5000)fail('Descripción demasiado larga');
    if(p.size&&String(p.size).length>100)fail('Presentación demasiado larga');
    if(p.families&&(!Array.isArray(p.families)||p.families.some(x=>!['Dulces','Frescos','Florales','Amaderados','Especiados','Cítricos','Frutales'].includes(x))))fail('Familia aromática inválida');
    if(p.notes&&Object.values(p.notes).some(v=>!Array.isArray(v)||v.length>30||v.some(x=>typeof x!=='string'||x.length>100)))fail('Notas inválidas');
    if(p.sourceUrl&&(!/^https:\/\//.test(p.sourceUrl)||p.sourceUrl.length>1000))fail('Fuente inválida');
    if(p.images&&(!Array.isArray(p.images)||p.images.length>8||p.images.some(i=>! /^(?:\/?assets\/(?:home\/)?[a-zA-Z0-9_-][a-zA-Z0-9_.-]*|\/api\/images\/product-[a-f0-9-]{36})$/.test(i))))fail('Galería inválida');
    if(p.promotion)validatePromotion(p.promotion);
    delete p.effectivePrice;
  }
  const expectedStock=new Map(before.products.map(p=>[p.id,p.stock]));let saleChanged=false;
  const seenSales=new Set();
  for(let i=0;i<next.sales.length;i++){
    let sale=next.sales[i];if(typeof sale.id!=='string'||seenSales.has(sale.id))fail('Identificador de venta inválido');seenSales.add(sale.id);
    const old=before.sales.find(s=>s.id===sale.id);
    if(old){
      const visibleSale=visible.sales.find(s=>s.id===sale.id);
      if(!visibleSale&&!admin){next.sales[i]=old;continue;}
      if(same(sale,visibleSale)){next.sales[i]=old;continue;}
      if(!can('Ventas'))fail('Sin permiso de ventas');saleChanged=true;
      if(old.orderId)fail('Gestioná la devolución desde el pedido para mantener sus estados consistentes');
      if(old.status!=='Completada'||!['Devuelta','Cancelada'].includes(sale.status))fail('No se puede modificar esa venta');
      for(const key of ['id','product','name','qty','total','date','channel','payment','actor'])if(!same(sale[key],old[key]))fail('No se puede alterar una venta histórica');
      if(typeof sale.reason!=='string'||!sale.reason.trim()||sale.reason.length>1000)fail('Ingresá un motivo válido');
      if(sale.restocked){const stock=expectedStock.get(old.product);if(stock===undefined)fail('Producto eliminado');expectedStock.set(old.product,(stock||0)+old.qty);}
      next.sales[i]={...old,status:sale.status,reason:sale.reason,restocked:!!sale.restocked,returnedAt:new Date().toISOString(),returnedBy:member.id};
    }else{
      if(!can('Ventas'))fail('Sin permiso de ventas');saleChanged=true;
      const p=before.products.find(p=>p.id===sale.product);
      if(!p||p.price===null||p.cost===null||!Number.isInteger(sale.qty)||sale.qty<1||p.stock===null||(expectedStock.get(p.id)??0)-reservedUnits(before,p.id)<sale.qty)fail('Precio, costo o stock insuficiente o reservado');
      if(!['Local','WhatsApp','Web'].includes(sale.channel)||!['Efectivo','Transferencia','Mercado Pago'].includes(sale.payment)||sale.status!=='Completada')fail('Datos de venta inválidos');
      expectedStock.set(p.id,expectedStock.get(p.id)-sale.qty);
      next.sales[i]={id:sale.id,product:p.id,name:p.name,qty:sale.qty,total:priceFor(p)*sale.qty,cost:p.cost*sale.qty,channel:sale.channel,payment:sale.payment,date:new Date().toISOString(),status:'Completada',actor:member.name};
    }
  }
  if(before.sales.some(s=>!seenSales.has(s.id)))fail('No se pueden eliminar ventas históricas');
  if(saleChanged)for(const [id,stock] of expectedStock){const p=next.products.find(x=>x.id===id);if(p&&p.stock!==stock)fail('La venta y el stock no coinciden');}
  for(const old of before.products){const incoming=next.products.find(p=>p.id===old.id),reserved=reservedUnits(before,old.id);if(reserved&&(!incoming||incoming.stock===null||incoming.stock<reserved))fail('Hay unidades reservadas de '+old.name);}
  if(!can('Productos'))for(const old of before.products){const incoming=next.products.find(p=>p.id===old.id);if(!incoming||!same({...incoming,stock:old.stock},old))fail('Sin permiso para modificar productos');}
  if(!can('Productos')&&next.products.length!==before.products.length)fail('Sin permiso de productos');
  for(const e of next.expenses)if(!amount(e.amount)||typeof e.category!=='string'||String(e.note||'').length>1000)fail('Gasto inválido');
  if(!same(input.bundles,visible.bundles)){
    if(!can('Configuración'))fail('Sin permiso para administrar combos');
    if(!Array.isArray(input.bundles)||input.bundles.length>100)fail('Combos inválidos');
    const ids=new Set();next.bundles=input.bundles.map(b=>{if(typeof b.id!=='string'||ids.has(b.id)||!String(b.name||'').trim()||b.name.length>200||typeof b.active!=='boolean'||!amount(b.price)||b.price<=0||!Array.isArray(b.items)||b.items.length<2||b.items.length>10)fail('Combo inválido');ids.add(b.id);const items=new Set();for(const i of b.items){if(!next.products.some(p=>p.id===i.id)||items.has(i.id)||!Number.isInteger(i.qty)||i.qty<1||i.qty>100)fail('Productos del combo inválidos');items.add(i.id);}return {id:b.id,name:b.name.trim(),active:b.active,price:b.price,items:b.items.map(i=>({id:i.id,qty:i.qty}))};});
  }
  for(const b of next.bundles||[])if(b.active&&b.items.some(i=>!next.products.some(p=>p.id===i.id)))fail('Desactivá el combo antes de eliminar sus productos');
  if(!same(input.coupons,visible.coupons)){
    if(!can('Configuración'))fail('Sin permiso para administrar cupones');
    if(!Array.isArray(input.coupons)||input.coupons.length>200)fail('Cupones inválidos');
    const couponCodes=new Set();next.coupons=input.coupons.map(c=>{validatePromotion(c);const code=String(c.code||'').trim().toUpperCase();if(!/^[A-Z0-9_-]{3,30}$/.test(code)||couponCodes.has(code)||!amount(c.minTotal||0))fail('Código o mínimo de cupón inválido');couponCodes.add(code);return {id:String(c.id),code,percent:c.percent,minTotal:c.minTotal||0,start:c.start||'',end:c.end||'',active:c.active};});
  }
  if(!same(input.users,visible.users)){
    if(!admin)fail('Solo administradores pueden gestionar perfiles');
    if(!Array.isArray(input.users)||input.users.length>50)fail('Perfiles inválidos');
    const emails=new Set(),userIds=new Set();
    next.users=input.users.map(u=>{
      const old=before.users.find(x=>x.id===u.id);
      if(typeof u.id!=='string'||userIds.has(u.id)||typeof u.name!=='string'||!u.name.trim()||u.name.length>100)fail('Perfil inválido');userIds.add(u.id);
      const role=['owner','paola'].includes(u.id)?'Administrador':'Empleado';
      const email=String(u.email||'').trim().toLowerCase();if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))fail('Correo inválido');if(email&&emails.has(email))fail('Correo repetido');if(email)emails.add(email);
      return {id:u.id,name:u.name.trim(),email,role,active:role==='Administrador'||!!u.active,permissions:role==='Administrador'?perms:(Array.isArray(u.permissions)?u.permissions.filter(p=>perms.includes(p)):[]),...(old?.accountId&&old.email===email?{accountId:old.accountId}:{})};
    });
    if(!next.users.find(u=>u.id==='owner')||!next.users.find(u=>u.id==='paola'))fail('No se pueden eliminar los administradores');
  }
  const current=next.users.find(u=>u.id===member.id);if(current)current.accountId=identity.userId;
  const s=next.settings;if(!s||!/^\d{8,18}$/.test(s.phone)||!amount(s.shipping,true)||String(s.about||'').length>10000||String(s.address||'').length>500||String(s.hours||'').length>500)fail('Configuración inválida');
  if(!admin&&!same(s.heroProducts||[],before.settings.heroProducts||[]))fail('Solo los administradores pueden editar la portada');
  if(s.heroProducts!==undefined&&(!Array.isArray(s.heroProducts)||s.heroProducts.length>12||(s.heroProducts.length>0&&s.heroProducts.length<5)||new Set(s.heroProducts).size!==s.heroProducts.length||s.heroProducts.some(id=>typeof id!=='string'||id.length>200)))fail('Selección de portada inválida');
  for(const [key,name] of [['instagram','Instagram'],['facebook','Facebook']]){if(!admin&&s[key]!==before.settings[key])fail('Solo los administradores pueden editar redes sociales');if(s[key]!==undefined)s[key]=socialUrl(s[key],name);}
  if(s.transfer&&String(s.transfer).length>500)fail('Datos de transferencia demasiado largos');
  if(s.giftPrice!==undefined&&!amount(s.giftPrice))fail('Costo de envoltorio inválido');
  if(s.giftEnabled!==undefined&&typeof s.giftEnabled!=='boolean')fail('Configuración de regalo inválida');
  if(s.policies&&(typeof s.policies!=='object'||Object.values(s.policies).some(v=>typeof v!=='string'||v.length>10000)))fail('Información de compra inválida');
  if(!next.categories||Object.keys(next.categories).some(c=>!['Perfumes','Regalería','Decoración'].includes(c))||Object.values(next.categories).some(v=>!Array.isArray(v)||v.length>100||v.some(x=>typeof x!=='string'||!x.trim()||x.length>100)))fail('Subcategorías inválidas');
  const details=[];for(const p of next.products){const old=before.products.find(x=>x.id===p.id);if(!old){details.push('Agregó producto '+p.name);continue;}for(const key of ['price','cost','stock','name','description','code'])if(!same(old[key],p[key]))details.push(`${p.name}: ${{price:"precio",cost:"costo",stock:"stock",name:"nombre",description:"descripción",code:"código"}[key]} de ${key==='description'?'[texto anterior]':String(old[key])} a ${key==='description'?'[texto nuevo]':String(p[key])}`);}for(const old of before.products)if(!next.products.some(p=>p.id===old.id))details.push('Eliminó producto '+old.name);for(const key of ['settings','users','categories','coupons','bundles','sales','expenses'])if(!same(before[key],next[key]))details.push('Actualizó '+({settings:'configuración',users:'perfiles',categories:'catálogos',coupons:'cupones',bundles:'combos',sales:'ventas',expenses:'gastos'}[key]));
  next.audit=[{date:new Date().toISOString(),user:member.name,userId:member.id,action:details.join(' · ')||'Guardó cambios en la tienda',details},...before.audit].slice(0,1000);
  next.favorites=[];return next;
}
