import { round,priceFor } from './commerce-policy.mjs';
export const activeReservations=(shop,now=Date.now())=>(shop.reservations||[]).filter(r=>Date.parse(r.expiresAt)>now);
export const reservedUnits=(shop,id,except='',now=Date.now())=>activeReservations(shop,now).filter(r=>r.orderId!==except).reduce((n,r)=>n+r.items.filter(i=>i.id===id).reduce((v,i)=>v+i.qty,0),0);
export const availableStock=(shop,id,except='',now=Date.now())=>{const p=shop.products.find(p=>p.id===id);return p?.stock===null?null:Math.max(0,(p?.stock||0)-reservedUnits(shop,id,except,now));};
export const netRevenue=s=>s.status==='Completada'?round(s.total-(s.refunded||0)):0;
export const netCost=s=>s.status==='Completada'?round(s.cost*(1-(s.returnedQty||0)/s.qty)):0;
export function dayInArgentina(date=new Date()){return new Intl.DateTimeFormat('en-CA',{timeZone:'America/Argentina/Buenos_Aires',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(date));}
export function applyReturn(shop,input,actor){
  const next=structuredClone(shop),sale=next.sales.find(s=>s.id===input.saleId);
  if(!sale||sale.status!=='Completada')throw Error('Venta no disponible para devolución');
  const qty=input.qty,remaining=sale.qty-(sale.returnedQty||0);
  if(!Number.isInteger(qty)||qty<1||qty>remaining)throw Error('Cantidad a devolver inválida');
  if(typeof input.reason!=='string'||!input.reason.trim()||input.reason.length>1000)throw Error('Ingresá el motivo');
  const max=round(sale.total-(sale.refunded||0)),suggested=qty===remaining?max:round(sale.total*qty/sale.qty);
  const refund=input.refund;
  if(!Number.isFinite(refund)||refund<0||refund>max||refund>suggested+.01)throw Error('El reintegro no puede superar el valor de las unidades devueltas');
  if(!['Pendiente','Realizado','Sin reintegro'].includes(input.refundStatus))throw Error('Estado del reintegro inválido');
  const date=new Date().toISOString();
  if(input.restock){const p=next.products.find(p=>p.id===sale.product);if(!p)throw Error('Producto eliminado: no se puede reponer');p.stock=(p.stock||0)+qty;}
  sale.returnedQty=(sale.returnedQty||0)+qty;sale.refunded=round((sale.refunded||0)+refund);
  const record={id:crypto.randomUUID(),saleId:sale.id,orderId:sale.orderId||null,product:sale.product,name:sale.name,qty,refund,refundStatus:input.refundStatus,refundAt:input.refundStatus==='Realizado'?date:null,reason:input.reason.trim(),restocked:!!input.restock,date,actor,payment:sale.payment};
  if(input.action==='exchange'){
    const replacement=next.products.find(p=>p.id===input.replacementId),units=input.replacementQty;
    if(!replacement||replacement.price===null||replacement.cost===null||!Number.isInteger(units)||units<1||units>100||availableStock(next,replacement.id)<units)throw Error('Precio, costo o stock del reemplazo insuficiente');
    const total=round(priceFor(replacement)*units);if(total<refund)throw Error('Para un cambio por menor valor, registrá devolución y venta por separado');
    replacement.stock-=units;record.refundStatus='Sin reintegro';record.refundAt=null;record.creditApplied=true;
    const replacementSale={id:crypto.randomUUID(),product:replacement.id,name:replacement.name,qty:units,total,cost:round(replacement.cost*units),cashReceived:round(total-refund),channel:sale.channel,payment:sale.payment,date,status:'Completada',actor,exchangeReturnId:record.id};
    record.exchangeSaleId=replacementSale.id;next.sales.push(replacementSale);
  }
  next.returns=[record,...(next.returns||[])];next.audit=[{date,user:actor,action:`${input.action==='exchange'?'Cambio':'Devolución'}: ${sale.name} × ${qty}; valor ${refund} (${record.refundStatus})`},...next.audit].slice(0,1000);
  return {shop:next,record};
}
export function cashSummary(shop,date){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date+'T12:00:00Z')))throw Error('Fecha inválida');
  const sales=shop.sales.filter(s=>dayInArgentina(s.date)===date),returns=shop.returns||[],expenses=shop.expenses.filter(e=>dayInArgentina(e.date)===date);
  const methods={Efectivo:0,Transferencia:0,'Mercado Pago':0};
  for(const s of sales){methods[s.payment]=(methods[s.payment]||0)+(s.cashReceived??s.total);}
  for(const charge of shop.orderCharges||[])if(dayInArgentina(charge.date)===date)methods[charge.payment]=(methods[charge.payment]||0)+charge.total;
  const refunds={Efectivo:0,Transferencia:0,'Mercado Pago':0};for(const r of returns)if(r.refundStatus==='Realizado'&&dayInArgentina(r.refundAt||r.date)===date)refunds[r.payment]=(refunds[r.payment]||0)+r.refund;
  const expense=round(expenses.reduce((n,e)=>n+e.amount,0));
  return {date,sales:sales.length,methods:Object.fromEntries(Object.entries(methods).map(([k,v])=>[k,round(v)])),refunds:Object.fromEntries(Object.entries(refunds).map(([k,v])=>[k,round(v)])),expense,pendingRefunds:round(returns.filter(r=>r.refundStatus==='Pendiente'&&dayInArgentina(r.date)===date).reduce((n,r)=>n+r.refund,0))};
}
