# Hernán Castelli · Digital Lab

Portafolio original inspirado en interfaces de ciencia ficción, con núcleo 3D, laboratorio interactivo y administración de proyectos mediante Google + Supabase. No utiliza assets de TRON.

## Ejecutar

Requiere Node 22.12+ o 24 y npm.

```sh
npm ci
npm run dev
npm test
npm run build
```

Abrir la dirección indicada por Vite. `/admin` abre administración. El servidor de producción debe servir `index.html` para rutas desconocidas (SPA fallback). Nunca exponer `.env`, fuentes privadas o credenciales de servicio.

## Activar la administración real

1. Crear un proyecto propio en Supabase.
2. Ejecutar `supabase/schema.sql` en SQL Editor. Es transaccional y permite repetir las políticas con los mismos nombres.
3. En Google Cloud, configurar OAuth para una aplicación web. Configurar pantalla de consentimiento y, si está en pruebas, agregar `hernanci32@gmail.com` como usuario de prueba. Registrar el callback HTTPS de Supabase que muestra Authentication → Providers → Google.
4. Habilitar Google en Supabase Auth con el client ID y secret de Google. Desactivar proveedores no usados y acceso anónimo. No poner el secret de Google en el frontend.
5. En Supabase Auth → URL Configuration, agregar el dominio del sitio como Site URL y los callbacks exactos `https://TU-DOMINIO/admin` y `http://127.0.0.1:5173/admin` para desarrollo. Evitar comodines en producción.
6. Copiar `.env.example` como `.env.local`, completar URL y **publishable key pública**. No usar `service_role` ni secret key. Reiniciar Vite o reconstruir después de configurar.
7. Entrar a `/admin`, continuar con Google y seleccionar `hernanci32@gmail.com`. Crear un borrador, editarlo, subir una portada y publicar.

Solo se considera administrador al usuario cuyo email confirmado coincide con el permitido y que tiene una identidad Google verificada con ese mismo email. La comprobación decisiva se ejecuta en PostgreSQL con RLS y registros de `auth`, no en `user_metadata` ni localStorage. El guard de React solo controla la presentación. La función de permisos no acepta parámetros, fija `search_path` vacío y consulta exclusivamente al usuario actual.

## Publicar

`npm run build` genera `dist/`. El hosting de Sites está definido en `.openai/hosting.json`. Las variables `VITE_*` se incluyen durante la compilación, por lo que requieren reconstruir para cambiar de Supabase. El hosting comienza privado y eso es independiente de la sesión Google del administrador. Para un portafolio visible al público hay que configurar explícitamente la audiencia del hosting.

## Estructura

- `src/App.tsx`: navegación, portada y proyectos publicados.
- `src/components/CoreScene.tsx`: geometría procedural, carga diferida, límite de densidad de píxeles, pausa y fallback.
- `src/components/Lab.tsx`: demos locales de carrito, reservas, gráfico y respuestas guiadas.
- `src/components/Admin.tsx`: OAuth, CRUD, borradores y subida de portadas.
- `src/lib/supabase.ts`: cliente público y modelo de proyecto.
- `src/lib/policy.mjs`: guard de presentación y validación de enlaces.
- `supabase/schema.sql`: esquema, RLS y Storage.
- `tests/`: pruebas de decisiones de acceso de interfaz y URLs peligrosas.

## Alcance y datos

No se inventaron proyectos, clientes o resultados. El archivo inicial está vacío. El laboratorio es una demostración: no procesa pagos, no agenda turnos y no invoca IA. Esas integraciones requieren servicios y configuración específicos.

El bucket de portadas es **público**: incluso una imagen de borrador es accesible a quien conozca su URL. Los textos de borrador están protegidos por RLS. Las imágenes se guardan con nombres aleatorios, hasta 5 MB, y solo JPG, PNG o WebP; SVG no se acepta. Una portada subida pero no guardada puede quedar sin uso. Eliminar un proyecto no elimina automáticamente su archivo; se conserva para evitar borrar imágenes compartidas. Gestionar archivos sobrantes desde Supabase Storage.

## Verificación pendiente con infraestructura real

La compilación y los tests locales no sustituyen probar RLS en tu proyecto de Supabase. Antes de abrirlo al público verificar:

1. Visitante sin sesión: solo lee publicados; no inserta, modifica, elimina ni sube imágenes.
2. Otra cuenta Google: mismos límites; tampoco puede obtener borradores mediante REST.
3. Propietario Google: crea borrador, lo consulta, edita, publica y elimina; sube imagen válida.
4. Intentos de cambiar `user_metadata`, usar proveedor email o sustituir el email no conceden administración.
5. Archivos de más de 5 MB, MIME no permitido y carpetas de otro usuario se rechazan en Storage.
6. Probar Google OAuth en la URL desplegada, refrescar `/admin` y cerrar sesión.

Accesibilidad: HTML semántico, enlace para saltar contenido, foco visible, tabs con flechas/Home/End, estado textual, movimiento reducido, pausa 3D y fallback WebGL. La escena se pausa al ocultar la pestaña y al salir de la portada. Verificar también teclado, zoom al 200%, lector de pantalla y un teléfono real. No se afirma certificación WCAG ni auditoría exhaustiva de seguridad.

Skills aplicadas: `design-taste-frontend` para diseño y React modular; `animate` para transiciones y movimiento reducido; `mobile-native` para viewport y tacto; `sites` para preparación y despliegue. Se consultó `security-scan` para seleccionar revisión de seguridad; un escaneo formal no se considera ejecutado con las pruebas locales.

## Laboratorio ampliado y campo gravitatorio

El núcleo usa `GravityField.tsx`: el cursor de mouse atrae la malla y las partículas, muestra un horizonte oscuro y libera la deformación al salir. La fuerza se interpola por frame mediante refs, sin renders de React por movimiento. Pausa global, pestaña oculta y movimiento reducido suspenden el efecto; el scroll táctil permanece libre.

Las demos se separan en `CommerceDemo`, `BookingDemo`, `DashboardDemo` y `AssistantDemo`, con pasos accesibles en `DemoShared`. El acabado del producto modifica el material 3D. La tienda calcula cantidades, accesorio y envío y entrega un resumen TXT; la reserva utiliza fechas locales próximas y disponibilidad ilustrativa; el dashboard calcula métricas según filtros y exporta CSV; el asistente sigue reglas locales y entrega una propuesta TXT. Ninguna demo procesa pagos, crea turnos, envía mensajes ni llama a una IA externa. Los datos de formulario se conservan solo en memoria de la página.
