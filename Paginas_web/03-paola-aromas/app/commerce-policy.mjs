import { availableStock,activeReservations } from './operations-policy.mjs';
export const orderStatuses=['Pendiente de pago','Pagado','Preparando','Enviado','Entregado','Cancelado'];
export const round=v=>Math.round((v+Number.EPSILON)*100)/100;
export function activeWindow(p,now=new Date()){
  return !!p?.active&&(!p.start||now>=new Date(p.start))&&(!p.end||now<=new Date(p.end));
}
export function priceFor(p,now=new Date()){return p.price===null?null:round(p.price*(activeWindow(p.promotion,now)?1-p.promotion.percent/100:1));}
export function validatePromotion(p){
  if(!p||typeof p.active!=='boolean'||!Number.isFinite(p.percent)||p.percent<=0||p.percent>=100)throw Error('Descuento inválido: usá un porcentaje entre 0 y 100');
  for(const k of ['start','end'])if(p[k]&&(!Number.isFinite(Date.parse(p[k]))||String(p[k]).length>40))throw Error('Fecha de promoción inválida');
  if(p.start&&p.end&&new Date(p.start)>=new Date(p.end))throw Error('La promoción debe finalizar después del inicio');
}
export function quoteOrder(shop,input){
  if(!Array.isArray(input.items)||!input.items.length||input.items.length>50)throw Error('Bolsa vacía o demasiado grande');
  const combined=new Map();for(const item of input.items){if(typeof item.id!=='string'||!Number.isInteger(item.qty)||item.qty<1||item.qty>1000)throw Error('Cantidad inválida');combined.set(item.id,(combined.get(item.id)||0)+item.qty);}
  const items=[...combined].map(([id,qty])=>{const p=shop.products.find(p=>p.id===id),price=p&&priceFor(p),stock=availableStock(shop,id);if(!p||price===null||price<=0||stock===null||stock<qty)throw Error('Precio o stock no disponible');return {id,name:p.name,qty,unitPrice:price,total:round(price*qty)};});
  let bundle=null;
  if(input.bundle){const b=(shop.bundles||[]).find(b=>b.id===input.bundle&&b.active),qty=input.bundleQty;if(!b||!Number.isInteger(qty)||qty<1||qty>100)throw Error('Combo no disponible');if(combined.size!==b.items.length||b.items.some(i=>combined.get(i.id)!==i.qty*qty))throw Error('Los productos del combo cambiaron');const original=items.reduce((n,i)=>n+i.total,0),total=round(b.price*qty);let remaining=total;items.forEach((item,index)=>{item.total=index===items.length-1?remaining:round(total*item.total/original);remaining=round(remaining-item.total);item.unitPrice=round(item.total/item.qty);});bundle={id:b.id,name:b.name,qty};}
  const subtotal=round(items.reduce((n,i)=>n+i.total,0));let discount=0,coupon='';
  if(input.coupon){const c=(shop.coupons||[]).find(c=>c.code===String(input.coupon).trim().toUpperCase());if(!c||!activeWindow(c)||subtotal<(c.minTotal||0))throw Error('Cupón no disponible, vencido o mínimo no alcanzado');discount=round(subtotal*c.percent/100);coupon=c.code;}
  if(!['pickup','shipping'].includes(input.delivery))throw Error('Elegí el tipo de entrega');
  if(input.delivery==='shipping'&&shop.settings.shipping===null)throw Error('La tarifa de envío todavía no está configurada');
  const shipping=input.delivery==='shipping'?shop.settings.shipping:0;
  const gift=!!input.gift;if(gift&&!shop.settings.giftEnabled)throw Error('El envoltorio para regalo no está disponible');const giftFee=gift?(shop.settings.giftPrice||0):0;
  if(input.giftMessage&& (typeof input.giftMessage!=='string'||input.giftMessage.length>300))throw Error('La dedicatoria debe tener hasta 300 caracteres');
  return {items,subtotal,discount,coupon,shipping,gift,giftFee,giftMessage:gift?String(input.giftMessage||'').trim():'',bundle,total:round(subtotal-discount+shipping+giftFee)};
}
export function advanceOrder(shop,order,input,actor){
  const next=structuredClone(order),updated=structuredClone(shop),target=input.status;
  if(!orderStatuses.includes(target))throw Error('Estado de pedido inválido');
  const transitions={'Pendiente de pago':['Pagado','Cancelado'],Pagado:['Preparando','Entregado','Cancelado'],Preparando:['Enviado','Entregado','Cancelado'],Enviado:['Entregado'],Entregado:[],Cancelado:[]};
  if(target!==order.status&&!transitions[order.status]?.includes(target))throw Error('Ese cambio de estado no está permitido');
  let stockChanged=false;const now=new Date().toISOString();
  if(order.status==='Pendiente de pago'&&target==='Pagado'){
    stockChanged=true;let remainingDiscount=order.discount;for(const [index,item] of order.items.entries()){const p=updated.products.find(p=>p.id===item.id),stock=availableStock(updated,item.id,order.id);if(!p||p.cost===null||stock===null||stock<item.qty)throw Error('Cargá el costo y verificá el stock antes de confirmar el pago');p.stock-=item.qty;
      const share=order.subtotal?item.total/order.subtotal:0;
      const itemDiscount=index===order.items.length-1?remainingDiscount:round(order.discount*share);remainingDiscount=round(remainingDiscount-itemDiscount);
      updated.sales.push({id:crypto.randomUUID(),orderId:order.id,product:p.id,name:item.name,qty:item.qty,total:round(item.total-itemDiscount),cost:round(p.cost*item.qty),channel:'Web',payment:order.payment,date:now,status:'Completada',actor});}
    next.paidAt=now;next.stockApplied=true;updated.reservations=activeReservations(updated).filter(r=>r.orderId!==order.id);
    if((order.shipping||0)+(order.giftFee||0)>0)updated.orderCharges=[...(updated.orderCharges||[]),{orderId:order.id,date:now,total:round((order.shipping||0)+(order.giftFee||0)),payment:order.payment}];
  }
  if(target==='Cancelado'&&order.status!=='Cancelado'){
    updated.reservations=activeReservations(updated).filter(r=>r.orderId!==order.id);
    if(typeof input.reason!=='string'||!input.reason.trim()||input.reason.length>1000)throw Error('Ingresá el motivo de la cancelación');next.reason=input.reason.trim();
    if(order.stockApplied){stockChanged=true;for(const sale of updated.sales.filter(s=>s.orderId===order.id)){if(sale.status!=='Completada'||sale.returnedQty)throw Error('El pedido tiene devoluciones: gestioná las unidades restantes desde Devoluciones');sale.status='Cancelada';sale.reason=next.reason;sale.restocked=!!input.restock;sale.returnedAt=now;sale.returnedBy=actor;
      if(input.restock){const p=updated.products.find(p=>p.id===sale.product);if(!p)throw Error('No se puede reponer un producto eliminado');p.stock=(p.stock||0)+sale.qty;}}
      updated.returns=[...(updated.returns||[]),...updated.sales.filter(s=>s.orderId===order.id).map(s=>({id:crypto.randomUUID(),saleId:s.id,orderId:order.id,product:s.product,name:s.name,qty:s.qty,refund:s.total,refundStatus:'Pendiente',reason:next.reason,restocked:!!input.restock,date:now,actor,payment:s.payment}))];
      if((order.shipping||0)+(order.giftFee||0)>0)updated.returns.push({id:crypto.randomUUID(),saleId:null,orderId:order.id,product:null,name:'Envío y envoltorio del pedido '+order.id.slice(0,8),qty:0,refund:round((order.shipping||0)+(order.giftFee||0)),refundStatus:'Pendiente',reason:next.reason,restocked:false,date:now,actor,payment:order.payment});
      next.stockApplied=false;
    }
  }
  if(input.tracking!==undefined){const tracking=String(input.tracking).trim();if(tracking.length>100||!/^[a-zA-Z0-9 ._-]*$/.test(tracking))throw Error('Código de seguimiento inválido');next.tracking=tracking;}
  if(target==='Enviado'&&(order.delivery!=='shipping'||!next.tracking))throw Error('Ingresá el seguimiento de Correo Argentino antes de confirmar el envío');
  if(input.note!==undefined){if(typeof input.note!=='string'||input.note.length>1000)throw Error('Nota demasiado larga');next.note=input.note;}
  next.status=target;next.updatedAt=now;next.history=[...(order.history||[]),{date:now,status:target,actor}];
  updated.audit=[{date:now,user:actor,action:'Pedido '+order.id.slice(0,8)+': '+target},...updated.audit].slice(0,1000);
  return {order:next,shop:updated,stockChanged};
}
