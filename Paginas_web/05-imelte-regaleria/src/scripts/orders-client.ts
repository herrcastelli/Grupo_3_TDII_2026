import { supabase } from './supabase';
const form=document.querySelector<HTMLFormElement>('#order-form');
const submit=document.querySelector<HTMLButtonElement>('#order-submit');
const feedback=document.querySelector<HTMLElement>('#order-feedback');
const states:Record<string,string>={pendiente:'Pendiente de revisión',en_revision:'En revisión',aprobado:'Aprobado · pago por coordinar',cancelado:'Cancelado'};
const money=(n:number)=>new Intl.NumberFormat('es-AR',{style:'currency',currency:'ARS'}).format(n);
let busy=false;
let pending:{snapshot:string,key:string}|null=null;
function selection(){
 const value=JSON.parse(localStorage.getItem('store-selection-v1')||'{}');
 return Object.entries(value).map(([id,quantity])=>({id:Number(id),quantity}));
}
async function loadOrders(){
 const {data:{user}}=await supabase.auth.getUser();
 const section=document.querySelector<HTMLElement>('#my-orders');
 const target=document.querySelector<HTMLElement>('#orders-list');
 if(!section||!target)return;
 section.hidden=!user;if(!user){target.replaceChildren();return;}
 target.textContent='Cargando tus pedidos…';
 const {data,error}=await supabase.from('orders').select('id,created_at,items,status,fulfillment,delivery_area,subtotal,shipping,admin_note').eq('user_id',user.id).order('created_at',{ascending:false}).limit(30);
 target.replaceChildren();
 if(error){target.textContent='No pudimos cargar tus pedidos. Tocá Actualizar para volver a intentarlo.';return;}
 if(!data?.length)target.textContent='Todavía no enviaste pedidos.';
 for(const order of data||[]){
  const entry=document.createElement('article');entry.className='order-entry';
  const title=document.createElement('h4');title.textContent=new Date(order.created_at).toLocaleString('es-AR',{dateStyle:'medium',timeStyle:'short'});entry.append(title);
  const status=document.createElement('p');status.textContent=states[order.status]||order.status;entry.append(status);
  const list=document.createElement('ul');for(const item of order.items){const li=document.createElement('li');li.textContent=item.quantity+' × '+item.name;list.append(li);}entry.append(list);
  const delivery=document.createElement('p');delivery.textContent=order.fulfillment==='retiro'?'Retiro a coordinar':'Envío · '+order.delivery_area;entry.append(delivery);
  if(order.status==='aprobado'){const total=document.createElement('p');total.textContent='Total confirmado: '+money(Number(order.subtotal)+Number(order.shipping))+'. El pago en línea todavía no está habilitado.';entry.append(total);}
  if(order.admin_note){const note=document.createElement('p');note.textContent=order.admin_note;entry.append(note);}target.append(entry);
 }
 const {data:admin}=await supabase.from('store_admins').select('user_id').eq('user_id',user.id).maybeSingle();
 const link=document.querySelector<HTMLElement>('#admin-link');if(link)link.hidden=!admin;
}
document.querySelector('#orders-refresh')?.addEventListener('click',()=>void loadOrders());
supabase.auth.onAuthStateChange(()=>setTimeout(()=>void loadOrders(),0));
void loadOrders();
document.querySelector('#order-fulfillment')?.addEventListener('change',()=>{
 const sending=(document.querySelector<HTMLSelectElement>('#order-fulfillment')?.value==='envio');
 document.querySelector<HTMLElement>('#delivery-area-label')!.hidden=!sending;
 document.querySelector<HTMLInputElement>('#order-area')!.required=sending;
});
if(form&&submit&&feedback)form.addEventListener('submit',async event=>{
 event.preventDefault();if(busy)return;
 busy=true;submit.disabled=true;feedback.textContent='Enviando tu pedido…';
 try{
  const {data:{user}}=await supabase.auth.getUser();
  if(!user){feedback.textContent='Iniciá sesión con Google desde el ícono de cuenta y después enviá tu pedido.';return;}
  const items=selection();if(!items.length){feedback.textContent='Agregá un producto antes de enviar el pedido.';return;}
  const fulfillment=document.querySelector<HTMLSelectElement>('#order-fulfillment')!.value;
  const area=fulfillment==='envio'?document.querySelector<HTMLInputElement>('#order-area')!.value.trim():'';
  const note=document.querySelector<HTMLTextAreaElement>('#order-note')!.value.trim();
  const snapshot=JSON.stringify({user:user.id,items,fulfillment,area,note});
  if(!pending||pending.snapshot!==snapshot)pending={snapshot,key:crypto.randomUUID()};
  // La misma solicitud usa una clave estable al reintentar después de un error de red.
  const {error}=await supabase.rpc('submit_order',{p_request_key:pending.key,p_items:items,p_fulfillment:fulfillment,p_delivery_area:area,p_note:note});
  if(error){feedback.textContent=error.message.includes('stock')?'La disponibilidad cambió. Recargá el catálogo y ajustá las cantidades; tu selección se conserva.':'No pudimos enviar el pedido. Revisá los datos y volvé a intentarlo; tu selección se conserva.';return;}
  feedback.textContent='Pedido recibido. Lo revisaremos antes de confirmar disponibilidad, envío y total. No se realizó ningún cobro.';
  // Solo vaciamos las unidades de la instantánea enviada, sin perder cambios durante la solicitud.
  const current=JSON.parse(localStorage.getItem('store-selection-v1')||'{}');
  for(const item of items){const remaining=Number(current[item.id]||0)-Number(item.quantity);if(remaining>0)current[item.id]=remaining;else delete current[item.id];}
  localStorage.setItem('store-selection-v1',JSON.stringify(current));
  document.dispatchEvent(new CustomEvent('order-sent',{detail:current}));
  pending=null;form.reset();document.querySelector<HTMLElement>('#delivery-area-label')!.hidden=true;document.querySelector<HTMLInputElement>('#order-area')!.required=false;
  await loadOrders();
 }catch{feedback.textContent='No pudimos conectar. Volvé a intentarlo; tu selección se conserva.';}
 finally{busy=false;submit.disabled=false;}
});
