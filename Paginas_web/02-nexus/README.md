# NEXUS · Hernán Castelli

Órbita es la dirección elegida por el usuario y la portada vigente. Primera fase funcional del portafolio; el producto completo sigue en desarrollo.

## Instalación y uso

Node.js 20.9 o superior; dependencias en package.json y package-lock.json.

```sh
npm ci
npm run dev
npm run typecheck
npm run build
npm start
```

Vista final local: http://127.0.0.1:3000/ mientras el servidor esté activo. El puerto 3001 se utiliza temporalmente para desarrollo. /prototypes redirige a /.

## Implementado

Escena orbital CSS con anillos, estrellas, atmósfera, satélites y núcleo energizable; inclinación con puntero compatible; profundidad por scroll en navegadores compatibles; conexiones animadas, barrido del instrumento y baliza de contacto. Pausa global, reposo de la escena al salir de pantalla, movimiento reducido, intro modal voluntaria y saltable, categorías con estados vacíos, osciloscopio configurable y NEXUS con respuestas locales estructuradas.

## Pendiente

Recorrido 3D completo por scroll, proyectos reales y rutas, RLC/Bode/polos y ceros, habilidades, CV, contacto funcional, autenticación, base de datos, archivos, administración, música autorizada, proveedor intercambiable de NEXUS y publicación. No hay backend de negocio, música ni base de datos configurados.

## Documentación

DESIGN.md y .impeccable/design.json registran Órbita; docs/PROTOTIPOS.md conserva el historial de tres direcciones. Solar y Vector ya no tienen implementación de ruta; sus capturas históricas se conservan. Consultar docs/ y ../CONTINUIDAD_CHAT.md para retomar. Guías aplicadas: Sites, design-taste-frontend, impeccable, prototype, animate y animation-performance; las instrucciones expresas del usuario prevalecen.

Intro actual: animación 3D procedimental de 13 segundos con Three.js, apertura automática salvo reduced motion y cierre automático; documentación en docs/VIDEO_INTRO.md. Sustituye la intro geométrica anterior. No requiere generador de video.
