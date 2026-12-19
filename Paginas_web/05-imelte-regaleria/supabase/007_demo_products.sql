begin;
alter table public.catalog_products add column is_demo boolean not null default false;
create or replace function public.save_product(p_id integer,p_data jsonb,p_expected timestamptz default null) returns integer language plpgsql security definer set search_path='' as $$
declare old public.catalog_products;v_id integer;v_name text:=trim(p_data->>'name');v_category bigint;v_category_name text;v_price numeric;v_cost numeric;v_stock int;v_low int;v_images jsonb;v_reason text:=trim(coalesce(p_data->>'reason',''));v_active boolean;
begin
 if not exists(select 1 from public.store_admins where user_id=auth.uid()) then raise exception 'Acceso administrativo requerido'; end if;
 if jsonb_typeof(p_data)<>'object' or v_name is null or char_length(v_name) not between 1 and 160
 or char_length(coalesce(p_data->>'description',''))>5000 or char_length(coalesce(p_data->>'brand',''))>100
 or char_length(coalesce(p_data->>'sku',''))>80 or char_length(coalesce(p_data->>'product_type',''))>80
 then raise exception 'Revisá los datos del producto'; end if;
 v_category:=(p_data->>'category_id')::bigint;
 select case when c.parent_id is null then c.name else parent.name end into v_category_name
 from public.categories c left join public.categories parent on parent.id=c.parent_id where c.id=v_category;
 if v_category_name is null then raise exception 'Seleccioná una categoría válida'; end if;
 v_price:=nullif(p_data->>'sale_price','')::numeric;v_cost:=nullif(p_data->>'acquisition_cost','')::numeric;
 v_stock:=nullif(p_data->>'stock','')::int;v_low:=nullif(p_data->>'low_stock_threshold','')::int;v_active:=coalesce((p_data->>'active')::boolean,true);
 if v_price<0 or v_cost<0 or v_stock<0 or v_low<0 or v_price>=10000000000 or v_cost>=10000000000 then raise exception 'Importes o cantidades inválidos'; end if;
 v_images:=coalesce(p_data->'images','[]'::jsonb);
 if jsonb_typeof(v_images)<>'array' or jsonb_array_length(v_images)>8 then raise exception 'Hasta ocho fotos por producto'; end if;
 if exists(select 1 from jsonb_array_elements_text(v_images) x where char_length(x)>1000 or x!~'^(https://[^[:space:]]+|/?productos/[a-zA-Z0-9._-]+)$') then raise exception 'Usá rutas de fotos existentes o enlaces HTTPS'; end if;
 if p_id is not null then
  select * into old from public.catalog_products where id=p_id for update;
  if not found then raise exception 'Producto no encontrado'; end if;
  if p_expected is null or old.updated_at<>p_expected then raise exception 'El producto cambió. Actualizá antes de guardar'; end if;
  if old.stock is not null and v_stock is null then raise exception 'No borres una cantidad configurada; indicá el stock real'; end if;
  v_id:=p_id;
 else v_id:=nextval('public.catalog_product_id_seq');end if;
 if v_stock is distinct from old.stock and (char_length(v_reason) not between 3 and 300) then raise exception 'Indicá el motivo del cambio de stock'; end if;
 insert into public.catalog_products(id,name,category,category_id,description,brand,product_type,sku,sale_price,stock,low_stock_threshold,images,active,updated_at)
 values(v_id,v_name,v_category_name,v_category,coalesce(p_data->>'description',''),coalesce(p_data->>'brand',''),coalesce(p_data->>'product_type',''),nullif(trim(p_data->>'sku'),''),v_price,v_stock,v_low,v_images,v_active,now())
 on conflict(id) do update set name=excluded.name,category=excluded.category,category_id=excluded.category_id,description=excluded.description,brand=excluded.brand,product_type=excluded.product_type,sku=excluded.sku,sale_price=excluded.sale_price,stock=excluded.stock,low_stock_threshold=excluded.low_stock_threshold,images=excluded.images,active=excluded.active,updated_at=excluded.updated_at;
 update public.catalog_products set is_demo=coalesce((p_data->>'is_demo')::boolean,false) where id=v_id;
 insert into public.product_costs(product_id,acquisition_cost) values(v_id,v_cost) on conflict(product_id) do update set acquisition_cost=excluded.acquisition_cost;
 if v_stock is distinct from old.stock then insert into public.inventory_movements(product_id,previous_stock,new_stock,reason,changed_by) values(v_id,old.stock,v_stock,v_reason,auth.uid());end if;
 return v_id;
end $$;

commit;