begin;
select set_config('request.jwt.claims',json_build_object('sub',id,'role','authenticated')::text,true) from auth.users where email='hernanci32@gmail.com';
set local role authenticated;
do $$
declare category_id bigint;v_product int;updated timestamptz;first_order uuid;second_order uuid;data jsonb;
begin
 category_id:=public.save_category('PRUEBA REVERTIDA');
 data:=jsonb_build_object('name','Producto de prueba revertida','category_id',category_id,'sale_price',100,'acquisition_cost',60,'stock',1,'low_stock_threshold',1,'reason','Prueba transaccional','images','[]'::jsonb,'active',true);
 v_product:=public.save_product(null,data,null);
 if not exists(select 1 from public.product_costs c where c.product_id=v_product and c.acquisition_cost=60) then raise exception 'Costo no guardado';end if;
 select p.updated_at into updated from public.catalog_products p where p.id=v_product;
 first_order:=public.submit_order(gen_random_uuid(),jsonb_build_array(jsonb_build_object('id',v_product,'quantity',1)),'retiro','','PRUEBA REVERTIDA');
 second_order:=public.submit_order(gen_random_uuid(),jsonb_build_array(jsonb_build_object('id',v_product,'quantity',1)),'retiro','','PRUEBA REVERTIDA');
 perform public.review_order(first_order,'aprobado',1,0,'Prueba');
 if not exists(select 1 from public.orders where id=first_order and subtotal=100) then raise exception 'Subtotal no recalculado'; end if;
 if not exists(select 1 from public.catalog_products p where p.id=v_product and reserved_stock=1) then raise exception 'Reserva no registrada';end if;
 begin
  perform public.review_order(second_order,'aprobado',1,0,'Prueba');raise exception 'TEST: reserva excedida';
 exception when others then if sqlerrm like 'TEST:%' then raise;end if;end;
 perform public.review_order(first_order,'cancelado',null,0,'Prueba');
 if not exists(select 1 from public.catalog_products p where p.id=v_product and reserved_stock=0) then raise exception 'Reserva no liberada';end if;
 perform public.review_order(second_order,'aprobado',1,0,'Prueba');
 select p.updated_at into updated from public.catalog_products p where p.id=v_product;
 begin
  perform public.save_product(v_product,data||jsonb_build_object('stock',0),updated);raise exception 'TEST: stock inferior a reserva';
 exception when check_violation then null;end;
 begin
  perform public.save_product(v_product,data,updated-interval '1 second');raise exception 'TEST: edición obsoleta aceptada';
 exception when others then if sqlerrm like 'TEST:%' then raise;end if;end;
 if (select count(*) from public.order_history where order_id=first_order)<>3 then raise exception 'Historial incompleto';end if;
 perform set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}',true);
 if exists(select 1 from public.product_costs) then raise exception 'Costos expuestos a clientes';end if;
 if exists(select 1 from public.inventory_movements) then raise exception 'Movimientos expuestos a clientes';end if;
 begin
  perform public.save_product(v_product,data,updated);raise exception 'TEST: escritura de cliente permitida';
 exception when others then if sqlerrm like 'TEST:%' then raise;end if;end;
 begin
  perform public.save_category('NO AUTORIZADA');raise exception 'TEST: categoría creada por cliente';
 exception when others then if sqlerrm like 'TEST:%' then raise;end if;end;
end $$;
reset role;
set local role anon;
do $$begin
 if not exists(select 1 from public.catalog_products where sale_price=100) then raise exception 'Catálogo no público';end if;
 begin perform * from public.product_costs;raise exception 'TEST: costo accesible por visitante';exception when insufficient_privilege then null;end;
end $$;
rollback;
select 'OK: catálogo público, costos privados, permisos, ajustes, edición concurrente, precios de servidor, reservas y liberación, historial; prueba revertida' as resultado;