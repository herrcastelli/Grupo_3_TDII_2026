begin;
create table public.catalog_products (
 id integer primary key, name text not null, category text not null,
 active boolean not null default true
);
create table public.store_admins (
 user_id uuid primary key references auth.users(id), created_at timestamptz not null default now()
);
create table public.orders (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id),
 request_key uuid not null,
 items jsonb not null,
 fulfillment text not null check (fulfillment in ('retiro','envio')),
 delivery_area text not null default '' check (char_length(delivery_area)<=160),
 customer_note text not null default '' check (char_length(customer_note)<=500),
 status text not null default 'pendiente' check (status in ('pendiente','en_revision','aprobado','cancelado')),
 subtotal numeric(12,2), shipping numeric(12,2),
 admin_note text not null default '' check (char_length(admin_note)<=500),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(user_id,request_key),
 check (subtotal is null or subtotal>=0), check (shipping is null or shipping>=0),
 check (status<>'aprobado' or (subtotal is not null and shipping is not null))
);
create index orders_user_created on public.orders(user_id,created_at desc);
alter table public.catalog_products enable row level security;
alter table public.store_admins enable row level security;
alter table public.orders enable row level security;
revoke all on public.catalog_products, public.store_admins, public.orders from anon, authenticated;
grant select on public.catalog_products to anon, authenticated;
grant select on public.orders, public.store_admins to authenticated;
create policy catalog_read on public.catalog_products for select using (active);
create policy admin_self_read on public.store_admins for select to authenticated using (user_id=auth.uid());
create policy order_read on public.orders for select to authenticated using (
 user_id=auth.uid() or exists(select 1 from public.store_admins where user_id=auth.uid())
);

create function public.submit_order(p_request_key uuid,p_items jsonb,p_fulfillment text,p_delivery_area text,p_note text)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_id uuid; v_items jsonb;
begin
 if v_user is null then raise exception 'Iniciá sesión para enviar el pedido'; end if;
 select id into v_id from public.orders where user_id=v_user and request_key=p_request_key;
 if v_id is not null then return v_id; end if;
 if p_request_key is null or jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items) not between 1 and 76
 then raise exception 'Selección inválida'; end if;
 if p_fulfillment not in ('retiro','envio') or p_fulfillment is null or p_note is null or char_length(p_note)>500
 or p_delivery_area is null or char_length(p_delivery_area)>160 or (p_fulfillment='envio' and char_length(trim(p_delivery_area))<3)
 then raise exception 'Revisá la entrega y tu comentario'; end if;
 if exists(select 1 from jsonb_array_elements(p_items) x where
 jsonb_typeof(x)<>'object' or coalesce(x->>'id','')!~'^[0-9]{1,3}$' or coalesce(x->>'quantity','')!~'^[0-9]{1,2}$')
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

create function public.review_order(p_id uuid,p_status text,p_subtotal numeric,p_shipping numeric,p_note text)
returns void language plpgsql security definer set search_path='' as $$
declare v_order public.orders;
begin
 if not exists(select 1 from public.store_admins where user_id=auth.uid()) then raise exception 'Acceso administrativo requerido'; end if;
 if p_status not in ('en_revision','aprobado','cancelado') or p_status is null or p_note is null or char_length(p_note)>500
 or p_subtotal<0 or p_shipping<0 or (p_status='aprobado' and (p_subtotal is null or p_shipping is null))
 then raise exception 'Revisá el estado y los importes'; end if;
 select * into v_order from public.orders where id=p_id for update;
 if not found then raise exception 'Pedido no encontrado'; end if;
 if v_order.status in ('aprobado','cancelado') then raise exception 'El pedido ya fue cerrado para revisión'; end if;
 update public.orders set status=p_status,subtotal=p_subtotal,shipping=p_shipping,admin_note=trim(p_note),updated_at=now() where id=p_id;
end $$;
revoke all on function public.submit_order(uuid,jsonb,text,text,text), public.review_order(uuid,text,numeric,numeric,text) from public,anon;
grant execute on function public.submit_order(uuid,jsonb,text,text,text), public.review_order(uuid,text,numeric,numeric,text) to authenticated;
insert into public.catalog_products(id,name,category) values (1,'Juego de tazas de cerámica','Hogar'),(2,'Cafeteras','Hogar'),(3,'Vasos con soporte','Hogar'),(4,'Juego de tazas floral','Hogar'),(5,'Bandejas tejidas','Hogar'),(6,'Vasos de doble pared','Hogar'),(7,'Set de cuidado facial con vitamina C','Cuidado personal'),(8,'Canastos tejidos','Hogar'),(9,'Tazas esmaltadas','Hogar'),(10,'Tazas y accesorios de vidrio','Hogar'),(11,'Set de cuidado facial Kojic Acid','Cuidado personal'),(12,'Tazas con diseño de gatos','Hogar'),(13,'Vasos de cerámica','Hogar'),(14,'Tazas de vidrio con plato','Hogar'),(15,'Bandejas rectangulares tejidas','Hogar'),(16,'Bandejas redondas tejidas','Hogar'),(17,'Canastos con asas','Hogar'),(18,'Cuencos decorados','Hogar'),(19,'Cuencos de cerámica','Hogar'),(20,'Vasos con tapa y sorbete','Hogar'),(21,'Habik For Men','Perfumería'),(22,'Asad Bourbon','Perfumería'),(23,'Jasoor','Perfumería'),(24,'Yeah! Man Parfum','Perfumería'),(25,'Hayaati Al Maleky','Perfumería'),(26,'Odyssey Mandarin Sky','Perfumería'),(27,'Masa — Pride','Perfumería'),(28,'Club de Nuit Intense Man','Perfumería'),(29,'Club de Nuit Lionheart Man','Perfumería'),(30,'Philos Shine','Perfumería'),(31,'Vintage Radio','Perfumería'),(32,'Odyssey Limoni','Perfumería'),(33,'Asad','Perfumería'),(34,'Philos Pura','Perfumería'),(35,'Natural Oud — Pride','Perfumería'),(36,'Club Sport Homme','Perfumería'),(37,'Victorioso','Perfumería'),(38,'Kings & Queens Blue','Perfumería'),(39,'Khamrah Qahwa','Perfumería'),(40,'Ameer Al Arab','Perfumería'),(41,'Qaed Al Fursan','Perfumería'),(42,'Salvo','Perfumería'),(43,'9 PM','Perfumería'),(44,'Fakhar Rose','Perfumería'),(45,'Fakhar Black','Perfumería'),(46,'Asad Zanzibar','Perfumería'),(47,'No. 2 Men','Perfumería'),(48,'Yum Yum','Perfumería'),(49,'Narissa For Her','Perfumería'),(50,'La Charmante Éclatant','Perfumería'),(51,'Mayar Natural Intense','Perfumería'),(52,'Ameerat Al Arab Privé Rose','Perfumería'),(53,'Haya','Perfumería'),(54,'Bade’e Al Oud Oud for Glory','Perfumería'),(55,'Bade’e Al Oud Honor & Glory','Perfumería'),(56,'Rose Mystery Intense','Perfumería'),(57,'Indomitable','Perfumería'),(58,'Bade’e Al Oud Sublime','Perfumería'),(59,'Sabah Al Ward Sugar','Perfumería'),(60,'Mohra','Perfumería'),(61,'Petra','Perfumería'),(62,'Fatima Velvet Love','Perfumería'),(63,'Yara Moi','Perfumería'),(64,'Qimmah For Women','Perfumería'),(65,'Yara Candy','Perfumería'),(66,'Teriaq','Perfumería'),(67,'Yara Tous','Perfumería'),(68,'Éclaire','Perfumería'),(69,'Yara','Perfumería'),(70,'Angham','Perfumería'),(71,'La Charmante','Perfumería'),(72,'Avant Silk','Perfumería'),(73,'Vogue Rouge','Perfumería'),(74,'Musamam White Intense','Perfumería'),(75,'Club de Nuit Maleka','Perfumería'),(76,'Sabah Al Ward','Perfumería');
commit;
