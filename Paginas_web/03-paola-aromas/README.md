# Entrega de Paola Aromas

Estado: 11 de octubre de 2026. Catálogo publicado con consultas por WhatsApp. No permite cobros ni nuevos pedidos en línea. Los historiales y las funciones administrativas existentes se conservan.

## Sitio publicado
- Dominio: https://paola-aromas.com.ar/
- Dirección alternativa: https://paola-aromas.bonnyvine128.chatgpt.site/
- Hosting actual: Sites, con Cloudflare Workers, D1 y R2 administrados por Sites. No está desplegado en una cuenta propia de Cloudflare.

## Qué incluye esta entrega
Código fuente y fotografías que existen en public, configuraciones de compilación, dependencias fijadas y scripts. No incluye contraseñas, tokens, dependencias instaladas, copias de la base de datos de producción ni imágenes subidas posteriormente a R2. La carpeta .openai de vinculación al proyecto actual se excluye deliberadamente para evitar publicaciones accidentales en la tienda original.

## Cómo modificar
1. Instalar Node.js 22.13 o posterior y npm.
2. Abrir esta carpeta en un editor como VS Code.
3. Ejecutar npm ci.
4. Crear .env.local a partir de .env.example y completar variables privadas por un canal seguro.
5. Ejecutar npm run dev. Vista local habitual: http://127.0.0.1:5173/.
6. Ejecutar npm run build antes de publicar.

La ejecución local no conecta automáticamente los datos de producción. Las funciones de servidor requieren los bindings DB (D1) y BUCKET (R2), configurados en el entorno que corresponda.

Mapa: public/boutique.css y public/boutique.js contienen el rediseño; public/app.js, commerce.js y operations.js contienen interfaz de catálogo, carrito y administración. public/customer-space.js contiene el panel del cliente. public/google-login.js y app/api/auth implementan el acceso con Google. app/api y app/shop-store.ts contienen servicios y permisos. db y drizzle contienen definiciones de datos. package.json contiene comandos y dependencias.

## Accesos para el cliente
El cliente puede editar productos y opciones desde Mi espacio si se le concede un rol autorizado. Para modificar código y publicar también necesita acceso al proyecto en el proveedor. Entregar este ZIP no transfiere automáticamente el dominio, el hosting ni los datos.

Antes de transferir control, acordar quién conserva la titularidad de NIC Argentina, la zona DNS en Cloudflare, el proyecto Sites y el proyecto OAuth de Google. Usar invitaciones y permisos cuando estén disponibles; nunca entregar una contraseña personal compartida. La posibilidad exacta de transferir el proyecto Sites debe comprobarse con el proveedor antes de comprometer una transferencia.

## Datos y fotografías alojadas
Descargar una copia completa desde el panel privado para resguardar los datos. La importación visible del panel restaura solo productos, catálogos y configuración; no es una restauración completa de ventas, clientes y pedidos. Conservar también todos los archivos de R2 y sus referencias. Las imágenes incluidas en public no sustituyen las imágenes subidas a R2.

Los scripts de MIGRACION-CLOUDFLARE.md son una preparación de referencia: no se realizó migración. Migrar requiere exportación y validación de datos e imágenes, nuevos bindings y pruebas antes de cambiar DNS.

## Google
Se usa acceso directo con Google. Configurar los orígenes autorizados del sitio en Google Cloud y conservar GOOGLE_SESSION_SECRET como secreto del servidor. No se requiere entregar secretos por chat. La prueba real de acceso con una cuenta Google sigue pendiente de confirmación del propietario.

## Documentación
GOOGLE-LOGIN.md: configuración de Google. MIGRACION-CLOUDFLARE.md: referencia de migración. PRODUCT-SOURCES.md: fuentes de productos. Algunos documentos históricos describen funcionalidades anteriores; esta guía prevalece sobre menciones a acceso con ChatGPT o cobros habilitados.

## Lista para una entrega completa
- Código: incluido.
- Dominio y HTTPS: activos en la última comprobación.
- Acceso administrativo del destinatario: pendiente de asignación.
- Acceso al hosting y capacidad de publicar: pendiente de acordar/verificar.
- Exportación privada de D1 y archivos R2: pendiente; no están en este ZIP.
- Configuración de Google y secretos: entregar/configurar de forma privada.
- Copia de seguridad, prueba de edición y prueba de acceso: realizar antes de transferir control.

## Catálogo actualizado
Versión 11: incluye 14 nuevas fichas con las fotografías aportadas: 10 de Regalería y 4 de Decoración. Nombres y descripciones editables, precios/costos/stock en blanco. La incorporación es única y no sobrescribe productos existentes ni repone fichas eliminadas posteriormente.

Versión 12: corregida la validación de fotos assets/home para permitir guardar precio y stock de todos los productos.
