import {supabase} from './supabase';
import fallback from './catalog-fallback.json';
type Item={id:number,name:string,category:string,description:string,brand:string,product_type:string,sale_price:number|null,stock:number|null,is_demo?:boolean,images:string[],category_id?:number,sku?:string,updated_at?:string,source?:string,family?:string};
let products:Item[]=fallback.map(p=>({id:p.id,name:p.nombre_provisional,category:p.categoria,description:p.descripcion,brand:('marca' in p?p.marca:'')||'',product_type:('tipo' in p?p.tipo:'')||'',sale_price:null,stock:null,images:['/'+p.imagen],source:'fuente' in p?p.fuente:undefined,family:'familia_olfativa' in p?p.familia_olfativa:undefined}));
let categoryData:{id:number,name:string,parent_id:number|null}[]=[];let cart:Record<string,number>={};let category='Todos';let limit=12;let detailId:number|null=null;
const catalog=document.querySelector<HTMLElement>('.products')!;
const cartDialog=document.querySelector<HTMLDialogElement>('#cart-dialog')!;
const accountDialog=document.querySelector<HTMLDialogElement>('#account-dialog')!;
const detailDialog=document.querySelector<HTMLDialogElement>('#product-dialog')!;
const money=(n:number)=>new Intl.NumberFormat('es-AR',{style:'currency',currency:'ARS'}).format(Number(n));
const text=(tag:string,value:string)=>{const node=document.createElement(tag);node.textContent=value;return node;};
try{const saved=JSON.parse(localStorage.getItem('store-selection-v1')||'{}');if(saved&&typeof saved==='object'&&!Array.isArray(saved))for(const [id,q] of Object.entries(saved))if(Number.isInteger(Number(id))&&Number(id)>0&&Number.isInteger(q)&&Number(q)>0&&Number(q)<=99)cart[id]=Number(q);}catch{}
function save(){try{localStorage.setItem('store-selection-v1',JSON.stringify(cart));}catch{document.querySelector('#cart-feedback')!.textContent='El navegador no permitió guardar la selección.';}renderCart();}
function add(item:Item){if(item.stock===0)return;cart[item.id]=Math.min(99,item.stock??99,(cart[item.id]||0)+1);save();document.querySelector('#cart-status')!.textContent=item.name+' agregado al carrito';}
function showProduct(item:Item){
 detailId=item.id;const img=document.querySelector<HTMLImageElement>('#detail-image')!;img.src=item.images[0]||'';img.alt=item.name;img.hidden=!item.images.length;
 document.querySelector('#detail-title')!.textContent=item.name;document.querySelector('#detail-description')!.textContent=item.description;
 document.querySelector('#detail-category')!.textContent=[item.brand,item.product_type,item.category].filter(Boolean).join(' · ');
 const family=document.querySelector<HTMLElement>('#detail-family')!;family.hidden=!item.family;family.textContent=item.family?'Perfil: '+item.family:'';
 const source=document.querySelector<HTMLAnchorElement>('#detail-source')!;source.hidden=!item.source;if(item.source)source.href=item.source;
 const status=document.querySelector('#detail-status')!;status.textContent=(item.sale_price===null?'Precio a confirmar':money(item.sale_price))+(item.is_demo?' · Precio de prueba':'')+' · '+(item.stock===null?'Disponibilidad a confirmar':item.stock===0?'Agotado':'Disponible');
 const addButton=document.querySelector<HTMLButtonElement>('#detail-add')!;addButton.disabled=item.stock===0;addButton.textContent=item.stock===0?'Agotado':'Agregar al carrito';
 const gallery=document.querySelector('#detail-gallery')!;gallery.replaceChildren();for(const [i,src] of item.images.entries()){const button=document.createElement('button');button.type='button';button.setAttribute('aria-label','Ver foto '+(i+1));const thumb=document.createElement('img');thumb.src=src;thumb.alt='Foto '+(i+1)+' de '+item.name;button.append(thumb);button.onclick=()=>{img.src=src;};gallery.append(button);}
 detailDialog.showModal();
}
function renderCatalog(){
 catalog.replaceChildren();
 const sort=document.querySelector<HTMLSelectElement>('#catalog-sort')!.value;const ordered=[...products].sort((a,b)=>sort==='price-up'?(a.sale_price??Infinity)-(b.sale_price??Infinity):sort==='price-down'?(b.sale_price??-Infinity)-(a.sale_price??-Infinity):sort==='new'?(b.updated_at||'').localeCompare(a.updated_at||''):a.id-b.id);for(const item of ordered){
  const card=document.createElement('article');card.className='product';card.dataset.category=item.category;card.dataset.brand=item.brand;card.dataset.type=item.product_type;card.dataset.id=String(item.id);card.dataset.subcategory=String(item.category_id||'');
  const photo=document.createElement('button');photo.className='product-open photo-open';photo.type='button';photo.setAttribute('aria-label','Ver '+item.name);photo.onclick=()=>showProduct(item);
  if(item.images.length){const img=document.createElement('img');img.className='real-photo';img.src=item.images[0];img.alt=item.name;img.loading='lazy';img.width=600;img.height=800;photo.append(img);}else photo.append(text('p','Ver producto'));
  const heading=document.createElement('h3');const title=document.createElement('button');title.className='product-open title-open';title.type='button';title.textContent=item.name;title.onclick=()=>showProduct(item);heading.append(title);
  const meta=text('p',[item.brand,item.product_type].filter(Boolean).join(' · ')||item.category);
  const price=text('p',item.sale_price===null?'Precio a confirmar':money(item.sale_price));if(item.is_demo)price.append(text('small',' · Precio de prueba'));price.className='product-price';
  const availability=text('p',item.stock===null?'Disponibilidad a confirmar':item.stock===0?'Agotado':'Disponible');availability.className=item.stock===0?'product-unavailable':'product-availability';
  const button=document.createElement('button');button.className='add-cart';button.type='button';button.dataset.product=String(item.id);button.disabled=item.stock===0;button.textContent=item.stock===0?'Agotado':'Agregar al carrito';button.onclick=()=>{add(item);button.textContent='Agregado al carrito';setTimeout(()=>button.textContent='Agregar al carrito',1200);};
  card.append(photo,heading,meta,price,availability,button);catalog.append(card);
 }
 const brands=document.querySelector<HTMLSelectElement>('#perfume-brand')!,types=document.querySelector<HTMLSelectElement>('#perfume-type')!;
 for(const [select,values,placeholder] of [[brands,products.filter(p=>p.category==='Perfumería').map(p=>p.brand),'Todas las marcas'],[types,products.filter(p=>p.category==='Perfumería').map(p=>p.product_type),'Todos los tipos']] as const){const value=select.value;select.replaceChildren(new Option(placeholder,''));for(const name of [...new Set(values)].filter(Boolean).sort())select.add(new Option(name,name));select.value=value;}
 filter();renderCart();
}
function filter(){
 const brand=document.querySelector<HTMLSelectElement>('#perfume-brand')!.value,type=document.querySelector<HTMLSelectElement>('#perfume-type')!.value;let matched=0;const search=document.querySelector<HTMLInputElement>('#catalog-search')!.value.trim().toLocaleLowerCase(),sub=document.querySelector<HTMLSelectElement>('#catalog-subcategory')!.value;
 document.querySelector<HTMLElement>('#perfume-filters')!.hidden=category!=='Perfumería';
 for(const card of catalog.querySelectorAll<HTMLElement>('.product')){const item=products.find(p=>p.id===Number(card.dataset.id))!;const matches=(!search||[item.name,item.brand,item.sku||''].join(' ').toLocaleLowerCase().includes(search))&&(!sub||card.dataset.subcategory===sub)&&(category==='Todos'||card.dataset.category===category)&&(category!=='Perfumería'||((!brand||card.dataset.brand===brand)&&(!type||card.dataset.type===type)));if(matches)matched++;card.hidden=!matches||matched>limit;}
 document.querySelector<HTMLElement>('.show-more')!.hidden=matched<=limit;const empty=document.querySelector<HTMLElement>('.empty-category')!;empty.hidden=matched!==0;empty.textContent='No hay productos con estos filtros. Probá otra categoría o limpiá los filtros.';
 document.querySelectorAll('[data-filter]').forEach(button=>button.setAttribute('aria-pressed',String((button as HTMLElement).dataset.filter===category)));
}
function choose(value:string){category=value;limit=12;const select=document.querySelector<HTMLSelectElement>('#catalog-subcategory')!;select.replaceChildren(new Option('Todas',''));const root=categoryData.find(c=>c.name===category&&!c.parent_id);const children=categoryData.filter(c=>c.parent_id===root?.id);for(const c of children)select.add(new Option(c.name,String(c.id)));document.querySelector<HTMLElement>('#subcategory-label')!.hidden=!children.length;filter();}
document.querySelectorAll<HTMLElement>('[data-filter]').forEach(button=>button.onclick=()=>choose(button.dataset.filter!));
document.querySelectorAll<HTMLAnchorElement>('header [data-category]').forEach(link=>link.onclick=()=>choose(link.dataset.category!));
document.querySelector('.show-more')!.addEventListener('click',()=>{limit+=12;filter();});
document.querySelectorAll('#perfume-brand,#perfume-type').forEach(select=>select.addEventListener('change',()=>{limit=12;filter();}));
document.querySelector('#perfume-reset')!.addEventListener('click',()=>{document.querySelector<HTMLSelectElement>('#perfume-brand')!.value='';document.querySelector<HTMLSelectElement>('#perfume-type')!.value='';limit=12;filter();});
function renderCart(){
 const target=document.querySelector('#cart-items')!;target.replaceChildren();let count=0;let knownTotal=0;let unknown=false;
 for(const [id,q] of Object.entries(cart)){
  const item=products.find(p=>p.id===Number(id));count+=q;
  const row=document.createElement('div');row.className='cart-row';row.append(text('h3',item?.name||'Producto '+id));
  if(!item){unknown=true;row.append(text('p','Este producto ya no está publicado. Quitalo antes de enviar tu pedido.'));}
  else if(item.sale_price!==null){knownTotal+=Number(item.sale_price)*q;row.append(text('p',money(Number(item.sale_price)*q)));}else unknown=true;
  const controls=document.createElement('div');controls.className='quantity-controls';
  for(const [label,action] of [['Quitar una unidad',-1],['Agregar una unidad',1],['Quitar producto',0]] as const){const button=document.createElement('button');button.type='button';button.textContent=action===-1?'−':action===1?'+':'Quitar';button.setAttribute('aria-label',label+' de '+(item?.name||'producto'));button.disabled=action===1&&(!item||item.stock===0);button.onclick=()=>{if(action===0)delete cart[id];else{cart[id]=Math.min(99,item?.stock??99,q+action);if(cart[id]<=0)delete cart[id];}save();};controls.append(button);if(action===-1)controls.append(text('span',q+' unidad'+(q===1?'':'es')));}
  row.append(controls);target.append(row);
 }
 if(!count)target.append(text('p','Tu carrito está vacío. Elegí los productos que te gusten.'));
 else target.append(text('p',unknown?'Subtotal parcial: '+money(knownTotal)+' · hay precios a confirmar.':'Subtotal de productos: '+money(knownTotal)+' · envío a confirmar.'));
 if(Object.keys(cart).some(id=>products.find(p=>p.id===Number(id))?.is_demo))target.append(text('p','Esta selección incluye precios de prueba; deben revisarse antes de cualquier compra.'));
 document.querySelector('#cart-count')!.textContent=String(count);document.querySelector<HTMLButtonElement>('#selection-export')!.disabled=!count;
}
document.querySelector('#cart-open')!.addEventListener('click',()=>{document.querySelector('#cart-feedback')!.textContent='';renderCart();cartDialog.showModal();});
document.querySelector('#account-open')!.addEventListener('click',()=>accountDialog.showModal());
document.querySelector('#detail-add')!.addEventListener('click',()=>{const item=products.find(p=>p.id===detailId);if(item){add(item);document.querySelector('#detail-status')!.textContent='Producto agregado a tu carrito.';}});
document.querySelector('#selection-export')!.addEventListener('click',()=>{const lines=Object.entries(cart).map(([id,q])=>q+' × '+(products.find(p=>p.id===Number(id))?.name||'Producto '+id));const blob=new Blob(['Mi selección\n\n'+lines.join('\n')+'\n\nDisponibilidad, precios y envío sujetos a revisión.'],{type:'text/plain;charset=utf-8'}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='mi-seleccion.txt';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);document.querySelector('#cart-feedback')!.textContent='Selección guardada. Todavía no se envió un pedido.';});
document.addEventListener('order-sent',event=>{cart=(event as CustomEvent).detail;renderCart();});
document.querySelector('#catalog-search')!.addEventListener('input',()=>{limit=12;filter();});document.querySelector('#catalog-subcategory')!.addEventListener('change',()=>{limit=12;filter();});document.querySelector('#catalog-sort')!.addEventListener('change',renderCatalog);
renderCatalog();
async function loadCatalog(){
 const {data,error}=await supabase.from('catalog_products').select('id,name,category,description,brand,product_type,sale_price,stock,reserved_stock,images,category_id,sku,updated_at,is_demo').eq('active',true).order('id').limit(1000);
 if(error||!data){const note=document.createElement('p');note.textContent='No pudimos actualizar el catálogo. Recargá para consultar los últimos cambios.';catalog.before(note);return;}
 products=data.map(p=>{const previous=products.find(i=>i.id===p.id);return {...p,stock:p.stock===null?null:p.stock-p.reserved_stock,source:previous?.source,family:previous?.family} as Item;});
 const {data:categories}=await supabase.from('categories').select('id,name,parent_id').order('name');
 categoryData=categories||[];const filters=document.querySelector('.filters')!;
 for(const c of (categories||[]).filter(c=>!c.parent_id)){if([...filters.querySelectorAll<HTMLElement>('[data-filter]')].some(b=>b.dataset.filter===c.name))continue;const button=document.createElement('button');button.type='button';button.dataset.filter=c.name;button.textContent=c.name;button.setAttribute('aria-pressed','false');button.onclick=()=>choose(c.name);filters.append(button);}
 renderCatalog();choose(category);
}
void loadCatalog();

