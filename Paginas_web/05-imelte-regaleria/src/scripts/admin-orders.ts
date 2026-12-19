import {supabase} from './supabase';
const status=document.querySelector<HTMLElement>('#admin-status')!;
const target=document.querySelector<HTMLElement>('#admin-orders')!;
const refresh=document.querySelector<HTMLButtonElement>('#admin-refresh')!;
const stateNames:Record<string,string>={pendiente:'Pendiente',en_revision:'En revisión',aprobado:'Aprobado',cancelado:'Cancelado'};
async function load(){
 refresh.disabled=true;target.replaceChildren();status.textContent='Comprobando acceso…';
 try{
  const {data:{user},error:authError}=await supabase.auth.getUser();
  if(!user||authError){status.textContent='Iniciá sesión en la tienda para acceder.';return;}
  const {data:admin,error:roleError}=await supabase.from('store_admins').select('user_id,can_manage_admins').eq('user_id',user.id).maybeSingle();
  if(roleError){status.textContent='No pudimos comprobar los permisos. Volvé a intentarlo.';return;}
  if(!admin){status.textContent='Tu cuenta todavía no tiene acceso administrativo.';return;}
  refresh.hidden=false;void loadSummary();document.querySelector<HTMLElement>('#admin-access')!.hidden=!admin.can_manage_admins;if(admin.can_manage_admins)void loadAdmins();
  const {data,error}=await supabase.from('orders').select('*').order('created_at',{ascending:false}).limit(100);
  if(error){status.textContent='No pudimos cargar los pedidos. Volvé a intentarlo.';return;}
  status.textContent=data?.length?'Revisá cada solicitud. Los importes se confirman en pesos argentinos.':'Todavía no hay pedidos para revisar.';
  for(const order of data||[]){
   const article=document.createElement('article');const title=document.createElement('h2');title.textContent='Pedido del '+new Date(order.created_at).toLocaleString('es-AR',{dateStyle:'medium',timeStyle:'short'});article.append(title);
   const state=document.createElement('p');state.textContent=stateNames[order.status];article.append(state);const contact=document.createElement('p');contact.textContent='Cuenta: '+(order.customer_email||'Correo no disponible');article.append(contact);
   const list=document.createElement('ul');for(const item of order.items){const li=document.createElement('li');li.textContent=item.quantity+' × '+item.name;list.append(li);}article.append(list);
   const delivery=document.createElement('p');delivery.textContent=order.fulfillment==='retiro'?'Retiro a coordinar':'Envío · '+order.delivery_area;article.append(delivery);
   if(order.customer_note){const note=document.createElement('p');note.textContent='Comentario: '+order.customer_note;article.append(note);}
   if(['pendiente','en_revision','aprobado'].includes(order.status)){
    const form=document.createElement('form');
    form.innerHTML='<label>Estado<select name="status"><option value="en_revision">En revisión</option><option value="aprobado">Aprobar disponibilidad y total</option><option value="cancelado">Cancelar</option></select></label><div class="amounts"><label>Productos · calculado en servidor (ARS)<input name="subtotal" type="number" min="0" max="9999999999" step="0.01"></label><label>Envío (ARS)<input name="shipping" type="number" min="0" max="9999999999" step="0.01"></label></div><label>Respuesta al cliente<textarea name="note" maxlength="500" rows="3"></textarea></label><button type="submit">Guardar revisión</button><p role="status"></p>';
    const field=(name:string)=>form.elements.namedItem(name) as HTMLInputElement;
    field('subtotal').value=order.subtotal??order.items.reduce((total:number,item:any)=>total+Number(item.unit_price||0)*item.quantity,0);field('subtotal').readOnly=true;if(order.status==='aprobado'){const select=field('status') as unknown as HTMLSelectElement;select.replaceChildren(new Option('Cancelar y liberar reserva','cancelado'));}field('shipping').value=order.shipping??'';field('note').value=order.admin_note||'';
    form.onsubmit=async event=>{
     event.preventDefault();const btn=form.querySelector('button')!;const msg=form.querySelector('[role=status]')!;
     const chosen=field('status').value;
     if(chosen==='aprobado'&&!field('shipping').value){msg.textContent='Completá el envío; usá 0 si no tiene costo. El subtotal se recalcula con los precios del catálogo.';return;}
     btn.disabled=true;msg.textContent='Guardando…';
     try{const {error}=await supabase.rpc('review_order',{p_id:order.id,p_status:chosen,p_subtotal:field('subtotal').value?Number(field('subtotal').value):null,p_shipping:field('shipping').value?Number(field('shipping').value):null,p_note:field('note').value});if(error){msg.textContent=error.message.includes('stock')||error.message.includes('precio')?'No se puede aprobar: configurá los precios y comprobá el stock en Inventario.':'No pudimos guardar. Actualizá para comprobar si el pedido cambió.';}else{await load();status.textContent='Revisión guardada. No se cobró ningún pago.';}}catch{msg.textContent='No pudimos conectar. Volvé a intentarlo.';}finally{btn.disabled=false;}
    };article.append(form);
   }else{const note=document.createElement('p');note.textContent=order.admin_note||'Revisión finalizada.';article.append(note);}target.append(article);
  }
 }catch{status.textContent='No pudimos conectar. Volvé a intentarlo.';}
 finally{refresh.disabled=false;}
}
refresh.onclick=()=>void load();void load();

async function loadAdmins(){
 const target=document.querySelector<HTMLElement>('#admin-members')!;
 const {data,error}=await supabase.rpc('list_store_admins');
 target.replaceChildren();
 if(error){target.textContent='No pudimos cargar los administradores.';return;}
 for(const member of data||[]){
  const row=document.createElement('p');const text=document.createElement('span');text.textContent=member.email+(member.owner?' · Propietario':' · Administrador');row.append(text);
  if(!member.owner){const button=document.createElement('button');button.textContent='Quitar acceso';button.style.marginLeft='16px';button.onclick=async()=>{if(!confirm('¿Quitar el acceso administrativo de '+member.email+'?'))return;button.disabled=true;const {error}=await supabase.rpc('remove_store_admin',{p_email:member.email});if(error){document.querySelector<HTMLElement>('#admin-access-status')!.textContent='No pudimos quitar el acceso. Volvé a intentarlo.';button.disabled=false;}else await loadAdmins();};row.append(button);}target.append(row);
 }
}
document.querySelector<HTMLFormElement>('#admin-add')!.onsubmit=async event=>{
 event.preventDefault();const form=event.currentTarget as HTMLFormElement;const button=form.querySelector('button')!;const status=document.querySelector<HTMLElement>('#admin-access-status')!;
 const email=document.querySelector<HTMLInputElement>('#admin-email')!.value.trim();
 if(!document.querySelector<HTMLInputElement>('#admin-confirm')!.checked)return;
 button.disabled=true;status.textContent='Asignando acceso…';
 try{const {error}=await supabase.rpc('add_store_admin',{p_email:email});if(error){status.textContent='No pudimos dar acceso. La persona debe iniciar sesión primero con Google en la tienda. Revisá también el correo.';}else{form.reset();status.textContent='Acceso administrativo habilitado.';await loadAdmins();}}catch{status.textContent='No pudimos conectar. Volvé a intentarlo.';}finally{button.disabled=false;}
};

async function loadSummary(){
 const {data:products,error}=await supabase.from('catalog_products').select('stock,low_stock_threshold');
 const {count:pending}=await supabase.from('orders').select('id',{count:'exact',head:true}).in('status',['pendiente','en_revision']);
 const target=document.querySelector<HTMLElement>('#admin-summary');if(!target)return;
 if(error){target.textContent='No pudimos cargar el resumen.';return;}
 target.textContent=(products?.length||0)+' productos · '+(products?.filter(p=>p.stock===0).length||0)+' agotados · '+(products?.filter(p=>p.stock!==null&&p.stock>0&&p.low_stock_threshold!==null&&p.stock<=p.low_stock_threshold).length||0)+' con stock bajo · '+(pending??0)+' pedidos pendientes. Pagos e informes de ventas todavía pendientes.';
}
