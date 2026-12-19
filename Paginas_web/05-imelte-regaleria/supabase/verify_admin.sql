begin;
select set_config('request.jwt.claims',json_build_object('sub',id,'role','authenticated')::text,true)
from auth.users where email='hernanci32@gmail.com';
set local role authenticated;
do $$
declare order_id uuid;
begin
 if not exists(select 1 from public.list_store_admins() where email='hernanci32@gmail.com' and owner)
 then raise exception 'Propietario no habilitado'; end if;
 begin
  perform public.remove_store_admin('hernanci32@gmail.com');
  raise exception 'TEST: propietario removible';
 exception when others then if sqlerrm like 'TEST:%' then raise; end if; end;
 order_id:=public.submit_order(gen_random_uuid(),'[{"id":75,"quantity":1}]','retiro','','PRUEBA REVERTIDA');
 begin
  perform public.review_order(order_id,'aprobado',null,null,'');
  raise exception 'TEST: aprobación sin importe';
 exception when others then if sqlerrm like 'TEST:%' then raise; end if; end;
 perform public.review_order(order_id,'aprobado',100,0,'Importe ficticio únicamente para prueba transaccional');
 if not exists(select 1 from public.orders where id=order_id and status='aprobado' and subtotal=100 and shipping=0)
 then raise exception 'Revisión no guardada'; end if;
 perform set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}',true);
 begin
  perform public.list_store_admins();
  raise exception 'TEST: lista de administradores expuesta';
 exception when others then if sqlerrm like 'TEST:%' then raise; end if; end;
 begin
  perform public.add_store_admin('hernanci32@gmail.com');
  raise exception 'TEST: permisos asignables por no propietario';
 exception when others then if sqlerrm like 'TEST:%' then raise; end if; end;
 begin
  perform public.review_order(order_id,'cancelado',null,null,'');
  raise exception 'TEST: revisión permitida a no administrador';
 exception when others then if sqlerrm like 'TEST:%' then raise; end if; end;
end $$;
rollback;
select 'OK: propietario, revisión con importes, protección de roles y acceso administrativo; prueba revertida' as resultado;
