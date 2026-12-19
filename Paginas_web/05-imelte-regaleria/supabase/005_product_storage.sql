begin;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('product-images','product-images',true,5242880,array['image/jpeg','image/png','image/webp','image/avif']);
create policy product_photo_admin_upload on storage.objects for insert to authenticated
with check(bucket_id='product-images' and exists(select 1 from public.store_admins where user_id=auth.uid()));
create policy product_photo_admin_list on storage.objects for select to authenticated
using(bucket_id='product-images' and exists(select 1 from public.store_admins where user_id=auth.uid()));
-- Solo fotografías comerciales: bucket público; no documentos, datos privados ni sobrescrituras.
commit;
