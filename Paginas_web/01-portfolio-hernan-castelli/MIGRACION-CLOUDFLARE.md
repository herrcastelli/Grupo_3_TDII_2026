# Migración a Cloudflare propio — 20/10/2026

Cloudflare es el host común elegido por el propietario. El sitio vigente sigue en Sites privado; la migración aún NO está publicada.

Se añadió wrangler.cloudflare.json para assets dist y fallback SPA. Build TypeScript/Vite y wrangler deploy --dry-run aprobados. workers_dev y preview_urls están deshabilitados; no añadir rutas ni habilitar URL pública sin protección Access exclusiva para el propietario y prueba de rechazo anónimo.

Conservar Supabase, sus registros, Storage y RLS. Antes de probar /admin en el nuevo origen, configurar URLs permitidas de retorno en Supabase y revisar orígenes Google según corresponda. No copiar service_role al navegador. Confirmar fuentes contra versión Sites 6 antes del despliegue final. No cambiar la audiencia del hosting a pública.

Actualización: sesión Cloudflare autenticada y Worker cargado sin rutas, workers.dev ni previews. API confirma enabled=false, previews_enabled=false, routes=[] y HTTP anónimo 404. Bloqueo actual: Access todavía no está habilitado en la cuenta (respuesta 403 access.api.error.not_enabled). Inventario central y continuidad: E:/facultas/web/hernan/wiki/migracion-cloudflare.md.

