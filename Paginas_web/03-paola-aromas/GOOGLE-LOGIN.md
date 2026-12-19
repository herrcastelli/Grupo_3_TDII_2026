# Acceso directo con Google — Paola Aromas

Implementación local en el proyecto original. No publicada.

Google Identity Services usa un botón oficial y una ventana de selección de cuenta. Devuelve un ID token al navegador, que lo envía por POST JSON del mismo origen a /api/auth/google. El servidor verifica firma RS256, emisor, audiencia, vencimiento, correo verificado y nonce. Crea una cookie firmada HttpOnly, Secure en HTTPS y SameSite=Lax durante 24 horas. No se usan las rutas de ChatGPT. No requiere secreto de cliente OAuth ni URI de redirección en este flujo con popup.

## Configuración de Google Cloud

Cliente web: 82316027401-ma7ipas6nudob57bg5j71p7nv0dea2gl.apps.googleusercontent.com

Orígenes JavaScript autorizados, sin barra final:
- https://paola-aromas.com.ar
- https://paola-aromas.bonnyvine128.chatgpt.site
- http://127.0.0.1:5173 (prueba local)
- http://localhost:5173 (si se usa localhost)

Dejar URIs de redirección vacíos. Completar pantalla de consentimiento, audiencia externa y usuarios de prueba si Google mantiene la aplicación en modo Prueba. El dominio personalizado debe tener HTTPS activo antes de probar allí.

## Variables privadas del servidor

- GOOGLE_CLIENT_ID: ID público anterior.
- GOOGLE_SESSION_SECRET: secreto aleatorio de al menos 32 bytes codificado en base64url. Ya generado solamente en .env.local ignorado por Git. NO copiarlo a código, historial ni navegador. Para producción configurarlo mediante secretos de Sites antes de desplegar la versión aprobada. Rotarlo invalida las sesiones.

## Identidades y permisos

Todos los endpoints de tienda usan getShopUser y cookies verificadas; los headers de identidad ChatGPT ya no autentican clientes ni administradores de la aplicación. Los roles no se aceptan desde el navegador. Se reutilizan las tablas existentes. Registrar un cliente inserta su perfil, pero no cambia stock, pedidos, precios ni imágenes.

Nuevos clientes: identificador google:<sub>. Si existe un perfil o administrador anterior con Gmail o correo Workspace acreditado por Google, se reutiliza su ID para conservar pedidos y favoritos sin reescribirlos. Si hay más de un ID para el correo se rechaza la vinculación para revisión manual. Correos externos a Gmail/Workspace pueden crear cuentas de cliente pero no se vinculan automáticamente ni reciben acceso administrativo por correo.

## Verificación pendiente antes de producción

Build y pruebas locales de autenticación; completar inicio real con Google, comprobar cookies en el alojamiento Sites y ambos dominios, cierre de sesión, acceso de administrador y aislamiento de pedidos. La compatibilidad efectiva del alojamiento no queda demostrada solo por compilación. No se modificaron DNS, registros de producción, D1 ni R2 del alojamiento.

## Publicación en Sites como catálogo — 2026-10-11
El usuario autorizó retirar métodos de pago para publicar las mejoras en Sites. POST /api/orders, /api/payments y /api/payments/webhook devuelven 410. Carrito de consulta por WhatsApp; no checkout, cobros ni reservas nuevas. Historial y administración conservados. Runtime Sites revision 3: MP_ACCESS_TOKEN y MP_WEBHOOK_SECRET retirados; GOOGLE_CLIENT_ID y GOOGLE_SESSION_SECRET agregados. No nuevas tablas, ninguna modificación directa de stock o pedidos existentes. Se conservan archivos de migración cancelada solo como referencia.
