# Paola Aromas — preparación para Cloudflare propio

Estado: proyecto original conservado; Worker empaquetado mediante dry-run sin publicar, sin cambios DNS ni escritura en almacenamiento remoto. .openai/hosting.json sigue enlazado a Sites para conservar la instalación anterior.

## Destino

Worker paola-aromas con D1 (binding DB) y R2 (binding BUCKET). Los nombres paola-aromas-db y paola-aromas-files son propuestas para recursos nuevos, no recursos ya creados. Mantener las versiones actuales de Vinext/Vite; no actualizar framework durante el traslado.

## Pasos antes de desplegar

1. Autenticar la terminal: `node node_modules/wrangler/bin/wrangler.js login`. Verificar identidad/cuenta con `whoami` y elegir la cuenta que tiene paola-aromas.com.ar.
2. Obtener una copia COMPLETA y reciente de la tienda publicada: panel administrador → Copias → Descargar todos los datos. Conservar aparte las copias e imágenes de R2. No usar la importación parcial de la página para migrar: omite pedidos y clientes.
3. Guardar el JSON privado bajo migration-private/. No guardar credenciales ni datos privados en Git. Al realizar el traslado final, suspender cambios/pedidos en origen y obtener una copia final para evitar divergencia y cobros duplicados.
4. Crear una base D1 VACÍA y un bucket R2 en la propia cuenta; esto requiere comprobar previamente la facturación habilitada para R2. Nunca importar sobre la base original de Sites.
5. Copiar .cloudflare-account.json.example a .cloudflare-account.json; reemplazar account_id y database_id por valores reales. Ese archivo no contiene tokens y queda ignorado por Git. Confirmar los nombres de los recursos.
6. Convertir copia completa: `node scripts/backup-to-d1.mjs migration-private/paola-aromas-copia.json migration-private/restore.sql`. El SQL incluye el esquema original, productos/configuración/ventas dentro de shop_state, pedidos, clientes, favoritos, caja y estadísticas. Request_limits se crea vacío (son límites de intentos transitorios). No reemplaza registros; falla si el destino ya tiene tablas. Mantener copia SQL privada.
7. Importar ese SQL SOLO en la D1 nueva, mediante Wrangler d1 execute con --remote --file. Validar recuentos, totales, stock, pedidos y perfiles contra el origen antes de publicar.
8. Trasladar las imágenes subidas a R2 con las mismas claves product-UUID y metadata contentType. Los assets del código ya vienen con el build; R2 es independiente. Obtener un inventario completo del bucket de origen; no suponer que la lista de productos actuales contiene todos los archivos históricos. Conservar backups/ existentes aparte o copiarlos explícitamente. Los conectores de Sites disponibles no ofrecen exportación íntegra de R2; este paso sigue pendiente.
9. Preparar build: `node scripts/run-framework.mjs build`, después `node scripts/prepare-cloudflare.mjs`. Este último NO publica ni modifica recursos.
10. Configurar secretos en el Worker de la propia cuenta: BOOTSTRAP_ADMIN_EMAIL, MP_ACCESS_TOKEN, MP_WEBHOOK_SECRET, GOOGLE_SESSION_SECRET. GOOGLE_CLIENT_ID es público y se incluye en la configuración. Leer secretos desde archivos privados/entrada estándar; no pegar en conversación ni pasarlos como argumentos. No hacer deploy con la configuración generada por --dry-run (contiene ID ficticio).
11. Publicar primero sobre workers.dev, sin conectar el dominio; proteger el acceso de pruebas y evitar pagos reales hasta verificar todos los flujos. Agregar ese origen real a Google Cloud, probar login/administrador/cliente, propiedad de pedidos, logout, fotos y backup. No cambiar DNS para esta prueba.
12. Coordinar el cambio final del dominio y webhooks de Mercado Pago. Pedidos activos del origen requieren reconciliación: no activar webhooks en ambos servidores sin estrategia para evitar procesamiento divergente. Revisar preferencia/back_urls y notification_url del destino. Google requiere el origen HTTPS final. No cortar el origen hasta verificar recuperación y rollback.

## Herramientas preparadas

- scripts/prepare-cloudflare.mjs: deriva manifiesto propio a partir del build existente; sin rutas DNS. Exige IDs reales excepto modo --dry-run.
- scripts/backup-to-d1.mjs: convierte copia completa a SQL para destino vacío; preserva identidades antiguas y cuerpos de pedidos. Nonces mutation_id se inicializan nulos; la próxima mutación genera uno nuevo. Rechaza archivo incompleto y salida ya existente.
- deployment/cloudflare/wrangler.json: salida ignorada, se vuelve a generar tras cada build.

La migración NO está hecha. No se crearon recursos de pago, importaron datos, copiaron R2 ni publicaron cambios. Wrangler whoami confirmó que todavía no hay sesión de Cloudflare en esta terminal.
