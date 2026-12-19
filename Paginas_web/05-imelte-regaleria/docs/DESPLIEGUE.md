# Despliegue

Imelte Regalería está publicada en https://tienda-aromas.hernanci32.workers.dev/ mediante assets estáticos de Astro en Cloudflare Workers. Worker: tienda-aromas.

El último despliegue contiene 82 archivos, incluido el cliente de autenticación Google/Supabase y la página /privacidad. Build correcto; despliegue Ready; sesión real comprobada en el sitio publicado. Google Auth Platform confirmó «En producción» el 12/10/2026, con permisos básicos openid, email y profile.

Para actualizar: npm run build y cargar dist en New deployment del Worker existente. Wrangler instalado/configurado sin sesión CLI; no se crearon tokens.

No hay dominio personalizado asociado. paola-aromas.com.ar permanece sin cambios.

Pendientes: tablas y políticas RLS, pedidos con revisión administrativa, inventario, precios reales, Mercado Pago y webhooks. Para endpoints dinámicos se necesitará adaptar Astro a Cloudflare. El carrito actual se conserva en el navegador y no envía pedidos.

La fuente canónica es src/pages/index.astro y src/scripts/auth-client.ts. El HTML independiente de vista previa es anterior al acceso real: no sobrescribir Astro con los antiguos scripts de sincronización.

Actualización de pedidos: despliegue de 85 archivos/3 páginas verificado. Pedidos autenticados y panel administrativo conectados a Supabase. Cuenta propietaria habilitada con autorización, gestión de administradores adicionales preparada. Prueba pública enviada y cancelada sin cobro. No hay Mercado Pago ni reserva de stock. Las operaciones actuales usan RPC de Supabase; no requieren endpoint dinámico de Astro.

Inventario: actualización Astro de4 páginas/87 assets con edición/carga de fotos/categorías y catálogo dinámico. La base comercial puede actualizarse desde el panel sin reconstruir assets. Actualizaciones del código continúan con build y carga dist en Worker. Solo fotos nuevas van a Storage; los originales restantes siguen en Cloudflare.
