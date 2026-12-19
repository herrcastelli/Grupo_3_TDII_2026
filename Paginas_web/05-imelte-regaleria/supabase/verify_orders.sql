-- Verificación transaccional: no deja pedidos ni modifica cuentas.
begin;
select set_config('request.jwt.claims',json_build_object('sub',id,'role','authenticated')::text,true)
from auth.users where email='hernanci32@gmail.com';
set local role authenticated;
do $$
declare first_id uuid; retry_id uuid; key uuid:=gen_random_uuid(); count_orders int;
begin
 first_id:=public.submit_order(key,'[{"id":75,"quantity":2}]','retiro','','PRUEBA TRANSACCIONAL');
 retry_id:=public.submit_order(key,'[{"id":75,"quantity":2}]','retiro','','PRUEBA TRANSACCIONAL');
 if first_id<>retry_id then raise exception 'Idempotencia fallida'; end if;
 select count(*) into count_orders from public.orders where id=first_id and status='pendiente' and customer_email='hernanci32@gmail.com';
 if count_orders<>1 then raise exception 'Lectura propia o contacto fallido'; end if;
 begin
  perform public.submit_order(gen_random_uuid(),'[{"id":999,"quantity":1}]','retiro','','');
  raise exception 'TEST: producto desconocido aceptado';
 exception when others then if sqlerrm like 'TEST:%' then raise; end if; end;
 begin
  perform public.submit_order(gen_random_uuid(),'[{"id":75,"quantity":100}]','retiro','','');
  raise exception 'TEST: cantidad inválida aceptada';
 exception when others then if sqlerrm like 'TEST:%' then raise; end if; end;
 begin
  update public.orders set status='aprobado',subtotal=1,shipping=0 where id=first_id;
  raise exception 'TEST: actualización directa permitida';
 exception when insufficient_privilege then null; end;
 begin
  perform public.review_order(first_id,'aprobado',1,0,'');
  raise exception 'TEST: revisión administrativa permitida a cliente';
 exception when others then if sqlerrm like 'TEST:%' then raise; end if; end;
 perform set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}',true);
 if exists(select 1 from public.orders where id=first_id) then raise exception 'RLS expone pedido ajeno'; end if;
end $$;
reset role;
set local role anon;
do $$
begin
 if (select count(*) from public.catalog_products)<>76 then raise exception 'Catálogo incompleto'; end if;
 begin
  perform public.submit_order(gen_random_uuid(),'[{"id":75,"quantity":1}]','retiro','','');
  raise exception 'TEST: envío anónimo permitido';
 exception when insufficient_privilege then null; end;
end $$;
rollback;
select 'OK: idempotencia, validación, RLS propia/ajena, sin escritura directa ni revisión de cliente ni envío anónimo; pruebas revertidas' as resultado;
