begin;
select set_config('request.jwt.claims',json_build_object('sub',id,'role','authenticated')::text,true) from auth.users where email='hernanci32@gmail.com';
set local role authenticated;
do $$
declare category_name text;category_id bigint;p public.catalog_products;count_selected int;payload jsonb;
begin
 foreach category_name in array array['Perfumería','Hogar','Ambientación','Iluminación','Cuidado personal'] loop
  category_id:=public.save_category(category_name);
  count_selected:=0;
  for p in select * from public.catalog_products where category=category_name and active order by id limit 3 loop
   payload:=to_jsonb(p)||jsonb_build_object('sale_price',10000,'is_demo',true,'acquisition_cost',(select acquisition_cost from public.product_costs where product_id=p.id));
   perform public.save_product(p.id,payload,p.updated_at);
   count_selected:=count_selected+1;
  end loop;
  while count_selected<3 loop
   count_selected:=count_selected+1;
   perform public.save_product(null,jsonb_build_object('name','Artículo de prueba · '||category_name||' '||count_selected,'category_id',category_id,'description','Producto de ejemplo para probar la tienda. Nombre, fotografías y datos comerciales pendientes de reemplazar por el administrador.','sale_price',10000,'is_demo',true,'active',true,'images','[]'::jsonb),null);
  end loop;
 end loop;
end $$;
reset role;
commit;
select category,count(*) as productos_de_prueba,min(sale_price) as precio_minimo,max(sale_price) as precio_maximo from public.catalog_products where is_demo group by category order by category;
