begin;
select set_config('request.jwt.claims',json_build_object('sub',id,'role','authenticated')::text,true) from auth.users where email='hernanci32@gmail.com';
set local role authenticated;
do $$
declare product_id int;order_id uuid;
begin
 select id into product_id from public.catalog_products where is_demo and stock-reserved_stock=3 order by id limit 1;
 if product_id is null then raise exception 'No hay ejemplo con tres unidades';end if;
 order_id:=public.submit_order(gen_random_uuid(),jsonb_build_array(jsonb_build_object('id',product_id,'quantity',3)),'retiro','','PRUEBA REVERTIDA: stock autorizado');
 perform public.review_order(order_id,'aprobado',1,0,'Prueba sin cobro');
 if not exists(select 1 from public.orders where id=order_id and subtotal=30000) then raise exception 'Subtotal incorrecto';end if;
 if not exists(select 1 from public.catalog_products where id=product_id and stock=3 and reserved_stock=3) then raise exception 'Reserva incorrecta';end if;
 perform public.review_order(order_id,'cancelado',null,0,'Prueba finalizada');
 if not exists(select 1 from public.catalog_products where id=product_id and stock=3 and reserved_stock=0) then raise exception 'Reserva no liberada';end if;
end $$;
rollback;
select 'OK: tres unidades a $10.000, subtotal $30.000, aprobación, reserva y cancelación; prueba revertida sin cobro' as resultado;
