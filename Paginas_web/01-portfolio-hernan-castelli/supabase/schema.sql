-- Run once in Supabase SQL Editor. No service_role key belongs in the browser.
begin;
create or replace function public.is_portfolio_admin()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from auth.users u
    join auth.identities i on i.user_id = u.id
    where u.id = auth.uid()
      and lower(u.email) = 'hernanci32@gmail.com'
      and u.email_confirmed_at is not null
      and i.provider = 'google'
      and lower(i.identity_data ->> 'email') = 'hernanci32@gmail.com'
      and i.identity_data ->> 'email_verified' = 'true'
  );
$$;
revoke all on function public.is_portfolio_admin() from public, anon, authenticated;
grant execute on function public.is_portfolio_admin() to authenticated;

create table if not exists public.projects (
 id uuid primary key default gen_random_uuid(),
 title text not null check (char_length(trim(title)) between 1 and 100),
 description text not null check (char_length(trim(description)) between 1 and 1000),
 category text not null default 'Sitio web' check(category in ('Sitio web','E-commerce','Aplicación web')),
 url text not null default '' check (url = '' or url ~ '^https?://[^[:space:]]+$'),
 image_url text not null default '' check (image_url = '' or image_url ~ '^https://[^[:space:]]+$'),
 tags text[] not null default '{}' check(cardinality(tags) <= 10),
 published boolean not null default false,
 created_at timestamptz not null default now()
);
alter table public.projects enable row level security;
revoke all on public.projects from anon, authenticated;
grant select on public.projects to anon, authenticated;
grant insert, update, delete on public.projects to authenticated;
create index if not exists projects_public_order on public.projects(published,created_at desc);
drop policy if exists "Published projects are readable" on public.projects;
create policy "Published projects are readable" on public.projects for select to anon,authenticated using(published = true);
drop policy if exists "Only verified owner can manage" on public.projects;
create policy "Only verified owner can manage" on public.projects for all to authenticated
using((select public.is_portfolio_admin())) with check((select public.is_portfolio_admin()));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('project-images','project-images',true,5242880,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types,public=excluded.public;
-- Covers are public assets. Never upload confidential draft images here.
drop policy if exists "Owner uploads project images" on storage.objects;
create policy "Owner uploads project images" on storage.objects for insert to authenticated
with check(bucket_id='project-images' and (storage.foldername(name))[1]=(select auth.uid())::text and (select public.is_portfolio_admin()));
drop policy if exists "Owner deletes project images" on storage.objects;
create policy "Owner deletes project images" on storage.objects for delete to authenticated
using(bucket_id='project-images' and (storage.foldername(name))[1]=(select auth.uid())::text and (select public.is_portfolio_admin()));
drop policy if exists "Owner reads image metadata" on storage.objects;
create policy "Owner reads image metadata" on storage.objects for select to authenticated
using(bucket_id='project-images' and (select public.is_portfolio_admin()));
commit;
