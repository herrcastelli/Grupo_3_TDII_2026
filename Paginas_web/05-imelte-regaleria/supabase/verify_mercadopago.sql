begin;
select set_config('request.jwt.claims',json_build_object('sub',id,'role','authenticated')::text,true) from auth.users where email='hernanci32@gmail.com';
do $$
declare product_id int; order_id uuid; result text;
begin
 if has_function_privilege('authenticated','public.confirm_mercadopago_payment(uuid,text,numeric,text)','execute')
 or has_function_privilege('anon','public.confirm_mercadopago_payment(uuid,text,numeric,text)','execute') then raise exception 'Client can confirm payments'; end if;
 select id into product_id from public.catalog_products where is_demo and stock=3 and reserved_stock=0 order by id limit 1;
 if product_id is null then raise exception 'Test product missing'; end if;
 order_id:=public.submit_order(gen_random_uuid(),jsonb_build_array(jsonb_build_object('id',product_id,'quantity',3)),'retiro','','PRUEBA REVERTIDA: webhook sin pago real');
 result:=public.confirm_mercadopago_payment(order_id,'999999999999999999',30000,'ARS');
 if result<>'amount_mismatch' then raise exception 'Unapproved order accepted'; end if;
 perform public.review_order(order_id,'aprobado',1,0,'Prueba sin cobro');
 result:=public.confirm_mercadopago_payment(order_id,'999999999999999999',1,'ARS');
 if result<>'amount_mismatch' then raise exception 'Wrong amount accepted'; end if;
 result:=public.confirm_mercadopago_payment(order_id,'999999999999999999',30000,'ARS');
 if result<>'confirmed' then raise exception 'Confirmation failed'; end if;
 result:=public.confirm_mercadopago_payment(order_id,'999999999999999999',30000,'ARS');
 if result<>'already_confirmed' then raise exception 'Not idempotent'; end if;
 if not exists(select 1 from public.orders where id=order_id and payment_status='pagado' and paid_at is not null) then raise exception 'Payment not saved'; end if;
 if not exists(select 1 from public.catalog_products where id=product_id and stock=0 and reserved_stock=0) then raise exception 'Stock consumed incorrectly'; end if;
 begin
   perform public.review_order(order_id,'cancelado',null,0,'Prueba');
   raise exception 'Paid order canceled';
 exception when check_violation then null;
 end;
end $$;
rollback;
select 'OK: permisos, importe, aprobación, pago idempotente, stock y bloqueo de cancelación. Prueba revertida, sin cobro.' as resultado;
