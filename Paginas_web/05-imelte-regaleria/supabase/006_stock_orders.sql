begin;
alter table public.catalog_products add column reserved_stock integer not null default 0 check(reserved_stock>=0);
alter table public.catalog_products add constraint stock_covers_reservations check(stock is null or stock>=reserved_stock);
create table public.order_history(id bigint generated always as identity primary key,order_id uuid not null references public.orders(id),status text not null,changed_by uuid,created_at timestamptz not null default now());
alter table public.order_history enable row level security;
revoke all on public.order_history from anon,authenticated;
grant select on public.order_history to authenticated;
create policy order_history_read on public.order_history for select to authenticated using(exists(select 1 from public.orders where id=order_id));
create function public.order_stock_rules() returns trigger language plpgsql security definer set search_path='' as $$
declare item jsonb;product public.catalog_products;priced jsonb:='[]';total numeric:=0;qty int;
begin
 if tg_op='INSERT' then
  for item in select * from jsonb_array_elements(new.items) loop
   select * into product from public.catalog_products where id=(item->>'id')::int;
   qty:=(item->>'quantity')::int;
   if not found or not product.active or (product.stock is not null and product.stock-product.reserved_stock<qty) then raise exception 'El stock cambió. Revisá tu selección'; end if;
   priced:=priced||jsonb_build_array(item||jsonb_build_object('unit_price',product.sale_price));
  end loop;new.items:=priced;
 elsif new.status='aprobado' and old.status<>'aprobado' then
  -- Bloqueos en orden de producto serializan reservas de las últimas unidades.
  perform id from public.catalog_products where id in(select (x->>'id')::int from jsonb_array_elements(new.items) x) order by id for update;
  for item in select * from jsonb_array_elements(new.items) loop
   select * into product from public.catalog_products where id=(item->>'id')::int;qty:=(item->>'quantity')::int;
   if product.stock is null or product.sale_price is null then raise exception 'Configurá precio y stock antes de aprobar'; end if;
   if not product.active or product.stock-product.reserved_stock<qty then raise exception 'No hay stock suficiente para aprobar'; end if;
   total:=total+product.sale_price*qty;
   update public.catalog_products set reserved_stock=reserved_stock+qty,updated_at=now() where id=product.id;
   priced:=priced||jsonb_build_array(item||jsonb_build_object('unit_price',product.sale_price));
  end loop;
  new.items:=priced;new.subtotal:=total;
 elsif new.status='cancelado' and old.status='aprobado' then
  perform id from public.catalog_products where id in(select (x->>'id')::int from jsonb_array_elements(old.items) x) order by id for update;
  for item in select * from jsonb_array_elements(old.items) loop
   update public.catalog_products set reserved_stock=reserved_stock-(item->>'quantity')::int,updated_at=now() where id=(item->>'id')::int;
  end loop;
 end if;
 return new;
end $$;
create trigger order_stock_check before insert or update of status on public.orders for each row execute function public.order_stock_rules();
create function public.log_order_status() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='INSERT' or new.status is distinct from old.status then insert into public.order_history(order_id,status,changed_by) values(new.id,new.status,auth.uid());end if;
 return new;
end $$;
create trigger order_status_history after insert or update of status on public.orders for each row execute function public.log_order_status();
revoke all on function public.order_stock_rules(),public.log_order_status() from public,anon,authenticated;
create or replace function public.review_order(p_id uuid,p_status text,p_subtotal numeric,p_shipping numeric,p_note text)
returns void language plpgsql security definer set search_path='' as $$
declare v_order public.orders;
begin
 if not exists(select 1 from public.store_admins where user_id=auth.uid()) then raise exception 'Acceso administrativo requerido'; end if;
 if p_status not in ('en_revision','aprobado','cancelado') or p_status is null or p_note is null or char_length(p_note)>500
 or p_shipping<0 or (p_status='aprobado' and p_shipping is null) then raise exception 'Revisá el estado y el envío'; end if;
 select * into v_order from public.orders where id=p_id for update;
 if not found then raise exception 'Pedido no encontrado'; end if;
 if v_order.status='cancelado' or (v_order.status='aprobado' and p_status<>'cancelado') then raise exception 'El pedido ya fue revisado'; end if;
 update public.orders set status=p_status,shipping=p_shipping,admin_note=trim(p_note),updated_at=now() where id=p_id;
 -- El subtotal de una aprobación lo recalcula order_stock_rules desde el catálogo.
end $$;
create or replace function public.submit_order(p_request_key uuid,p_items jsonb,p_fulfillment text,p_delivery_area text,p_note text)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_id uuid; v_items jsonb;
begin
 if v_user is null then raise exception 'Iniciá sesión para enviar el pedido'; end if;
 select id into v_id from public.orders where user_id=v_user and request_key=p_request_key;
 if v_id is not null then return v_id; end if;
 if p_request_key is null or jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items) not between 1 and 100
 then raise exception 'Selección inválida'; end if;
 if p_fulfillment not in ('retiro','envio') or p_fulfillment is null or p_note is null or char_length(p_note)>500
 or p_delivery_area is null or char_length(p_delivery_area)>160 or (p_fulfillment='envio' and char_length(trim(p_delivery_area))<3)
 then raise exception 'Revisá la entrega y tu comentario'; end if;
 if exists(select 1 from jsonb_array_elements(p_items) x where
 jsonb_typeof(x)<>'object' or coalesce(x->>'id','')!~'^[0-9]{1,9}$' or coalesce(x->>'quantity','')!~'^[0-9]{1,2}$')
 then raise exception 'Productos inválidos'; end if;
 if exists(select 1 from jsonb_array_elements(p_items) x left join public.catalog_products c on c.id=(x->>'id')::int
 where c.id is null or not c.active or (x->>'quantity')::int not between 1 and 99)
 or (select count(distinct (x->>'id')::int) from jsonb_array_elements(p_items) x)<>jsonb_array_length(p_items)
 then raise exception 'Revisá los productos y las cantidades'; end if;
 -- Los nombres se toman del catálogo; el cliente no fija precios, estados ni propietario.
 select jsonb_agg(jsonb_build_object('id',c.id,'name',c.name,'quantity',(x->>'quantity')::int) order by c.id)
 into v_items from jsonb_array_elements(p_items) x join public.catalog_products c on c.id=(x->>'id')::int;
 insert into public.orders(user_id,request_key,items,fulfillment,delivery_area,customer_note)
 values(v_user,p_request_key,v_items,p_fulfillment,trim(p_delivery_area),trim(p_note))
 on conflict(user_id,request_key) do nothing returning id into v_id;
 if v_id is null then select id into v_id from public.orders where user_id=v_user and request_key=p_request_key; end if;
 return v_id;
end $$;


commit;
