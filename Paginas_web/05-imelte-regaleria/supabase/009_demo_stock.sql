begin;
select set_config('request.jwt.claims',json_build_object('sub',id,'role','authenticated')::text,true) from auth.users where email='hernanci32@gmail.com';
set local role authenticated;
do $$
declare p public.catalog_products;
begin
 for p in select * from public.catalog_products where is_demo order by id loop
  perform public.save_product(p.id,to_jsonb(p)||jsonb_build_object('stock',3,'reason','Stock de prueba: tres unidades autorizadas por Castelli','acquisition_cost',(select acquisition_cost from public.product_costs where product_id=p.id)),p.updated_at);
 end loop;
end $$;
reset role;
commit;
select category,count(*) as ejemplos,min(stock) as stock_minimo,max(stock) as stock_maximo from public.catalog_products where is_demo group by category order by category;
