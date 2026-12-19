begin;
alter table public.store_admins add column can_manage_admins boolean not null default false;
-- Autorización explícita de Castelli: cuenta que utilizó para comprobar Google.
insert into public.store_admins(user_id,can_manage_admins)
select id,true from auth.users where email='hernanci32@gmail.com'
on conflict(user_id) do update set can_manage_admins=true;
create function public.list_store_admins() returns table(email text,owner boolean)
language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.store_admins where user_id=auth.uid() and can_manage_admins)
 then raise exception 'Solo el propietario puede gestionar administradores'; end if;
 return query select u.email::text,a.can_manage_admins from public.store_admins a join auth.users u on u.id=a.user_id order by a.created_at;
end $$;
create function public.add_store_admin(p_email text) returns void
language plpgsql security definer set search_path='' as $$
declare target_id uuid;
begin
 if not exists(select 1 from public.store_admins where user_id=auth.uid() and can_manage_admins)
 then raise exception 'Solo el propietario puede gestionar administradores'; end if;
 select id into target_id from auth.users where lower(email)=lower(trim(p_email)) and email_confirmed_at is not null;
 if target_id is null then raise exception 'La persona debe iniciar sesión en la tienda con Google primero'; end if;
 insert into public.store_admins(user_id) values(target_id) on conflict(user_id) do nothing;
end $$;
create function public.remove_store_admin(p_email text) returns void
language plpgsql security definer set search_path='' as $$
declare target_id uuid;
begin
 if not exists(select 1 from public.store_admins where user_id=auth.uid() and can_manage_admins)
 then raise exception 'Solo el propietario puede gestionar administradores'; end if;
 select a.user_id into target_id from public.store_admins a join auth.users u on u.id=a.user_id
 where lower(u.email)=lower(trim(p_email)) and not a.can_manage_admins;
 if target_id is null then raise exception 'No se puede quitar al propietario'; end if;
 delete from public.store_admins where user_id=target_id and not can_manage_admins;
end $$;
revoke all on function public.list_store_admins(),public.add_store_admin(text),public.remove_store_admin(text) from public,anon;
grant execute on function public.list_store_admins(),public.add_store_admin(text),public.remove_store_admin(text) to authenticated;
commit;
