begin;
alter table public.orders add column customer_email text;
create function public.set_order_contact() returns trigger language plpgsql security definer set search_path='' as $$
begin
 select email into new.customer_email from auth.users where id=new.user_id;
 return new;
end $$;
revoke all on function public.set_order_contact() from public,anon,authenticated;
create trigger order_contact before insert on public.orders for each row execute function public.set_order_contact();
commit;
