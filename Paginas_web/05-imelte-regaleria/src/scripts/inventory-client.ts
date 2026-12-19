import {supabase} from './supabase';
type Product={id:number,name:string,description:string,brand:string,sku:string|null,category:string,category_id:number,product_type:string,sale_price:number|null,stock:number|null,reserved_stock:number,low_stock_threshold:number|null,active:boolean,is_demo:boolean,images:string[],updated_at:string};
type Category={id:number,name:string,parent_id:number|null};
let products:Product[]=[];let categories:Category[]=[];let costs=new Map<number,number|null>();let editing:Product|null=null;
const status=document.querySelector<HTMLElement>('#inventory-status')!;
const workspace=document.querySelector<HTMLElement>('#inventory-workspace')!;
const editor=document.querySelector<HTMLElement>('#product-editor')!;
const form=document.querySelector<HTMLFormElement>('#product-form')!;
const field=(name:string)=>form.elements.namedItem(name) as HTMLInputElement;
const money=(value:number|null)=>value===null?'Sin configurar':new Intl.NumberFormat('es-AR',{style:'currency',currency:'ARS'}).format(Number(value));
const text=(tag:string,value:string)=>{const e=document.createElement(tag);e.textContent=value;return e;};
function categoryName(id:number){const c=categories.find(c=>c.id===id);if(!c)return 'Sin categoría';const parent=categories.find(p=>p.id===c.parent_id);return parent?parent.name+' / '+c.name:c.name;}
async function load(){
 status.textContent='Cargando inventario…';
 try{
  const {data:{user},error}=await supabase.auth.getUser();if(!user||error){status.textContent='Iniciá sesión en la tienda para acceder.';workspace.hidden=true;return;}
  const {data:admin}=await supabase.from('store_admins').select('user_id').eq('user_id',user.id).maybeSingle();
  if(!admin){status.textContent='Tu cuenta no tiene acceso administrativo.';workspace.hidden=true;return;}
  const results=await Promise.all([supabase.from('catalog_products').select('*').order('name'),supabase.from('product_costs').select('*'),supabase.from('categories').select('*').order('name')]);
  if(results.some(r=>r.error))throw new Error('load');
  products=results[0].data as Product[];costs=new Map(results[1].data!.map(p=>[p.product_id,p.acquisition_cost]));categories=results[2].data as Category[];
  workspace.hidden=false;status.textContent='Los costos de adquisición solo son visibles para administradores.';
  fillCategories();render();await movements();
 }catch{status.textContent='No pudimos cargar el inventario. Recargá la página para volver a intentarlo.';}
}
function fillCategories(){
 const selected=document.querySelector<HTMLSelectElement>('#inventory-category')!.value;
 for(const [select,rootOnly,empty] of [[document.querySelector('#inventory-category'),false,'Todas'],[field('category_id'),false,'Seleccioná una categoría'],[document.querySelector('#category-form select'),true,'Crear categoría principal']] as const){
  const target=select as HTMLSelectElement;const previous=target.value;target.replaceChildren(new Option(empty,''));for(const c of categories.filter(c=>!rootOnly||!c.parent_id))target.add(new Option(categoryName(c.id),String(c.id)));target.value=previous;
 }
 document.querySelector<HTMLSelectElement>('#inventory-category')!.value=selected;
 const list=document.querySelector('#category-list')!;list.replaceChildren();const ul=document.createElement('ul');for(const c of categories)ul.append(text('li',categoryName(c.id)));list.append(ul);
}
function render(){
 const search=document.querySelector<HTMLInputElement>('#inventory-search')!.value.trim().toLocaleLowerCase();
 const category=document.querySelector<HTMLSelectElement>('#inventory-category')!.value;
 const availability=document.querySelector<HTMLSelectElement>('#inventory-stock')!.value;
 const order=document.querySelector<HTMLSelectElement>('#inventory-sort')!.value;
 const root=categories.find(c=>String(c.id)===category);
 const filtered=products.filter(p=>[p.name,p.brand,p.sku||''].join(' ').toLocaleLowerCase().includes(search)&&(!category||p.category_id===Number(category)||(!root?.parent_id&&categories.find(c=>c.id===p.category_id)?.parent_id===Number(category)))&&(!availability||(availability==='unknown'&&p.stock===null)||(availability==='zero'&&p.stock===0)||(availability==='low'&&p.stock!==null&&p.stock>0&&p.low_stock_threshold!==null&&p.stock<=p.low_stock_threshold)||(availability==='available'&&p.stock!==null&&p.stock>0)||(availability==='inactive'&&!p.active)));
 filtered.sort((a,b)=>order==='stock'?(a.stock??Infinity)-(b.stock??Infinity):order==='price'?(a.sale_price??Infinity)-(b.sale_price??Infinity):order==='updated'?b.updated_at.localeCompare(a.updated_at):a.name.localeCompare(b.name,'es'));
 const target=document.querySelector('#inventory-list')!;target.replaceChildren();
 for(const p of filtered){
  const row=document.createElement('tr');const name=document.createElement('td');name.append(text('strong',p.name),text('small',categoryName(p.category_id)),text('small',[p.brand,p.sku,p.active?'Publicado':'Sin publicar'].filter(Boolean).join(' · ')));row.append(name);
  for(const value of [money(p.sale_price),money(costs.get(p.id)??null)]){const cell=text('td',value);cell.className='numeric';row.append(cell);}
  const stock=text('td',p.stock===null?'Sin configurar':String(p.stock));stock.className=p.stock===0?'stock-zero':p.stock!==null&&p.low_stock_threshold!==null&&p.stock<=p.low_stock_threshold?'stock-low':'';
  if(p.reserved_stock)stock.append(text('small','Reservadas: '+p.reserved_stock+' · disponibles: '+((p.stock??0)-p.reserved_stock)));if(p.low_stock_threshold!==null)stock.append(text('small','Umbral: '+p.low_stock_threshold));row.append(stock);
  const action=document.createElement('td');const button=document.createElement('button');button.type='button';button.textContent='Editar';button.setAttribute('aria-label','Editar '+p.name);button.onclick=()=>edit(p);action.append(button);row.append(action);target.append(row);
 }
 document.querySelector<HTMLElement>('#inventory-empty')!.hidden=!!filtered.length;
 const unknown=products.filter(p=>p.stock===null).length,zero=products.filter(p=>p.stock===0).length,low=products.filter(p=>p.stock!==null&&p.stock>0&&p.low_stock_threshold!==null&&p.stock<=p.low_stock_threshold).length;
 document.querySelector<HTMLElement>('#inventory-summary')!.textContent=products.length+' productos · '+zero+' agotados · '+low+' con stock bajo · '+unknown+' con stock sin configurar.';
}
function edit(product:Product|null){
 editing=product;form.reset();document.querySelector<HTMLElement>('#product-feedback')!.textContent='';document.querySelector<HTMLElement>('#upload-feedback')!.textContent='';
 document.querySelector<HTMLElement>('#editor-title')!.textContent=product?'Editar '+product.name:'Agregar producto';
 for(const name of ['name','description','brand','sku','category_id','product_type','sale_price','stock','low_stock_threshold'])field(name).value=String((product as any)?.[name]??'');
 field('acquisition_cost').value=String(product?costs.get(product.id)??'':'');field('active').checked=product?.active??true;field('is_demo').checked=product?.is_demo??false;field('images').value=product?.images?.join('\n')||'';
 editor.hidden=false;preview();editor.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});field('name').focus({preventScroll:true});
}
function preview(){const target=document.querySelector('#product-photo-preview')!;target.replaceChildren();for(const src of field('images').value.split('\n').map(s=>s.trim()).filter(Boolean).slice(0,8)){if(!/^(https:\/\/|\/?productos\/)/.test(src))continue;const img=document.createElement('img');img.src=src;img.alt='Foto del producto';target.append(img);}}
field('images').addEventListener('input',preview);
document.querySelector('#new-product')!.addEventListener('click',()=>edit(null));document.querySelector('#cancel-product')!.addEventListener('click',()=>{editor.hidden=true;editing=null;});
document.querySelector('#inventory-refresh')!.addEventListener('click',()=>void load());
document.querySelectorAll('#inventory-search,#inventory-category,#inventory-stock,#inventory-sort').forEach(input=>input.addEventListener('input',render));
form.onsubmit=async event=>{
 event.preventDefault();const button=document.querySelector<HTMLButtonElement>('#save-product')!;const feedback=document.querySelector<HTMLElement>('#product-feedback')!;button.disabled=true;feedback.textContent='Guardando…';
 try{
  const value=(name:string)=>field(name).value.trim();
  const data:any={};for(const name of ['name','description','brand','sku','product_type','reason'])data[name]=value(name);
  for(const name of ['sale_price','acquisition_cost','stock','low_stock_threshold'])data[name]=value(name)===''?null:Number(value(name));
  data.category_id=Number(value('category_id'));data.active=field('active').checked;data.is_demo=field('is_demo').checked;data.images=value('images').split('\n').map(s=>s.trim()).filter(Boolean);
  const {data:id,error}=await supabase.rpc('save_product',{p_id:editing?.id??null,p_data:data,p_expected:editing?.updated_at??null});
  if(error){feedback.textContent=error.code==='23505'?'Ese SKU ya pertenece a otro producto.':error.message.includes('cambió')?'Otro administrador modificó este producto. Actualizá antes de guardar.':error.message.includes('stock')||error.code==='23514'?'Revisá el stock e indicá el motivo del cambio.':'No pudimos guardar. Revisá los campos y volvé a intentarlo.';return;}
  await load();editing=products.find(p=>p.id===id)||null;feedback.textContent='Producto guardado. Los cambios ya están disponibles en el catálogo.';field('reason').value='';
 }catch{feedback.textContent='No pudimos conectar. Tu edición se conserva; volvé a intentarlo.';}finally{button.disabled=false;}
};
document.querySelector<HTMLFormElement>('#category-form')!.onsubmit=async event=>{
 event.preventDefault();const form=event.currentTarget as HTMLFormElement;const button=form.querySelector('button')!;const feedback=document.querySelector<HTMLElement>('#category-feedback')!;button.disabled=true;
 try{const {error}=await supabase.rpc('save_category',{p_name:(form.elements.namedItem('name') as HTMLInputElement).value,p_parent:(form.elements.namedItem('parent') as HTMLSelectElement).value||null});if(error){feedback.textContent='No pudimos crear la categoría. Revisá su nombre.';}else{form.reset();await load();feedback.textContent='Categoría disponible para asignar a tus productos.';}}catch{feedback.textContent='No pudimos conectar. Volvé a intentarlo.';}finally{button.disabled=false;}
};
async function movements(){
 const target=document.querySelector('#movement-list')!;const {data,error}=await supabase.from('inventory_movements').select('*').order('created_at',{ascending:false}).limit(50);target.replaceChildren();
 if(error){target.textContent='No pudimos cargar los movimientos.';return;}if(!data?.length){target.textContent='Todavía no hay cambios de stock registrados.';return;}
 for(const m of data){const p=text('p',(products.find(p=>p.id===m.product_id)?.name||'Producto')+' · '+(m.previous_stock??'Sin configurar')+' → '+m.new_stock+' · '+m.reason+' · '+new Date(m.created_at).toLocaleString('es-AR'));p.className='movement';target.append(p);}
}
document.querySelector<HTMLButtonElement>('#upload-photos')!.onclick=async()=>{
 const button=document.querySelector<HTMLButtonElement>('#upload-photos')!;const feedback=document.querySelector<HTMLElement>('#upload-feedback')!;
 const files=[...document.querySelector<HTMLInputElement>('#product-upload')!.files||[]];const urls=field('images').value.split('\n').map(s=>s.trim()).filter(Boolean);
 if(!files.length){feedback.textContent='Seleccioná una foto para subir.';return;}if(files.length+urls.length>8){feedback.textContent='Podés usar hasta ocho fotos por producto.';return;}
 if(files.some(f=>f.size>5*1024*1024||!['image/jpeg','image/png','image/webp','image/avif'].includes(f.type))){feedback.textContent='Usá JPG, PNG, WebP o AVIF de hasta 5 MB por foto.';return;}
 button.disabled=true;feedback.textContent='Subiendo fotos…';
 try{for(const file of files){const ext=({'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/avif':'avif'} as any)[file.type];const path=crypto.randomUUID()+'.'+ext;const {error}=await supabase.storage.from('product-images').upload(path,file,{contentType:file.type,upsert:false});if(error)throw error;const {data}=supabase.storage.from('product-images').getPublicUrl(path);urls.push(data.publicUrl);field('images').value=urls.join('\n');}document.querySelector<HTMLInputElement>('#product-upload')!.value='';preview();feedback.textContent='Fotos subidas. Guardá el producto para publicarlas en su ficha.';}catch{feedback.textContent='No pudimos subir todas las fotos. Las que se cargaron están en la lista; seleccioná solo las restantes.';}finally{button.disabled=false;}
};
void load();
