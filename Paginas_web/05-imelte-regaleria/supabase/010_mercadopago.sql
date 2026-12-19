begin;
alter table public.orders add column payment_status text not null default 'sin_pagar' check(payment_status in ('sin_pagar','pagado'));
alter table public.orders add column mercadopago_payment_id text unique;
alter table public.orders add column paid_at timestamptz;
alter table public.orders add constraint paid_order_consistent check(payment_status <> 'pagado' or (status='aprobado' and paid_at is not null and mercadopago_payment_id is not null));

-- Only the server role may confirm a payment; clients/admins cannot call this RPC.
create function public.confirm_mercadopago_payment(p_order uuid,p_payment text,p_amount numeric,p_currency text)
returns text language plpgsql security definer set search_path='' as $$
declare o public.orders; item jsonb;
begin
 if p_payment is null or p_payment !~ '^[0-9]+$' or p_currency is distinct from 'ARS' or p_amount is null or p_amount<=0 then
   raise exception 'Invalid payment';
 end if;
 select * into o from public.orders where id=p_order for update;
 if not found then return 'order_not_found'; end if;
 if o.subtotal is null or o.shipping is null or o.subtotal+o.shipping<>p_amount then return 'amount_mismatch'; end if;
 if o.payment_status='pagado' then
   if o.mercadopago_payment_id=p_payment then return 'already_confirmed'; end if;
   return 'different_payment_requires_review';
 end if;
 if o.status<>'aprobado' then return 'order_not_approved'; end if;
 perform id from public.catalog_products where id in(select (x->>'id')::int from jsonb_array_elements(o.items) x) order by id for update;
 for item in select * from jsonb_array_elements(o.items) loop
   update public.catalog_products set stock=stock-(item->>'quantity')::int,
     reserved_stock=reserved_stock-(item->>'quantity')::int,updated_at=now()
     where id=(item->>'id')::int and stock is not null and reserved_stock>=(item->>'quantity')::int;
   if not found then raise exception 'Reservation missing'; end if;
 end loop;
 update public.orders set payment_status='pagado',mercadopago_payment_id=p_payment,paid_at=now(),updated_at=now() where id=p_order;
 insert into public.order_history(order_id,status,changed_by) values(p_order,'pagado',null);
 return 'confirmed';
end $$;
revoke all on function public.confirm_mercadopago_payment(uuid,text,numeric,text) from public,anon,authenticated;
grant execute on function public.confirm_mercadopago_payment(uuid,text,numeric,text) to service_role;
commit;
