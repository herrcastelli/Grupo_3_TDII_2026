# Operación

## Edición y archivos

Editar portada y textos en components/OrbitExperience.tsx; osciloscopio y respuestas de NEXUS en components/LabTools.tsx. Estilos de la dirección elegida en components/orbit.css. CMS pendiente. Datos confirmados: Hernán Castelli, estudiante de ingeniería electrónica. Universidad, experiencia, habilidades, proyectos, fotografía, CV y contacto siguen pendientes; no inventarlos.

Carga de archivos pendiente: validar en servidor tamaño, extensión y MIME real, generar nombres y aplicar permisos de almacenamiento.

## Uso de la interfaz

Pausar movimiento detiene ciclos CSS y restablece inclinación; los controles siguen disponibles. Desenergizar núcleo pone en reposo sus anillos y geometría central; la atmósfera conserva movimiento salvo pausa global. Energizar dispara un pulso de 1,2 s. La escena orbital entra en reposo fuera de pantalla. Iniciar secuencia y Reproducir secuencia abren un dialog modal; Escape, Entrar al laboratorio y Saltar secuencia lo cierran. El foco vuelve al botón Iniciar secuencia. Movimiento reducido está definido pero pendiente de emulación específica.

## Seguridad y configuración

Primera fase sin claves ni administración. Antes de CMS: autenticación de servidor, autorización por mutación, RLS y validación. Contacto requiere rate limit, antispam y proveedor de envío. NEXUS generativo requiere backend, límites de costos, contenido público y aislamiento de instrucciones recuperadas. Variables futuras en .env.example; no pedir secretos por chat.

## Despliegue y respaldo

No desplegado. Comandos locales en README; vista final en http://127.0.0.1:3000/. Antes de publicar completar alcance elegido, revisar encabezados/CSP, URL real, sitemap, robots, secretos y acceso. Sites requiere registro, sincronización, empaquetado y publicación; otra plataforma requiere proyecto y configuración propios.

Conservar código y lockfile en repositorio cuando se configure; instalar con npm ci. node_modules y .next se regeneran. Al integrar persistencia, documentar y probar exportación, respaldo y restauración de datos y archivos.
