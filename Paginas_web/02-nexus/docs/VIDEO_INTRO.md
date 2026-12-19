# Introducción cinematográfica de NEXUS — 13 segundos

Estado: guion preparado; video pendiente de generación mediante Higgsfield, todavía sin conectar. No se ha generado un MP4 ni consumido créditos.

## Guion
- 0–3 s: cámara macro atraviesa pistas de cobre y componentes de una PCB realista; diseño electrónico.
- 3–5 s: banco de laboratorio, sondas y osciloscopio con señal coherente; medición y validación.
- 5–8 s: microcontrolador, firmware y actuadores de un brazo robótico; sistemas embebidos y control.
- 8–11 s: señales viajan entre antenas y equipos de comunicación; telecomunicaciones y procesamiento de señales.
- 11–13 s: componentes convergen hacia un núcleo geométrico cian sobre fondo azul noche; enlace visual con Órbita.

Es una síntesis de áreas representativas, no una lista exhaustiva ni una afirmación de experiencia personal.

## Prompt de producción
Create a 13-second photorealistic cinematic 3D film about representative electronic engineering disciplines. Physically plausible copper PCB traces, capacitors and IC packages; precision test bench with oscilloscope and probes; embedded microcontroller controlling a robotic actuator; radio antennas and signal processing equipment. Elegant continuous camera travel with restrained transitions. Deep navy environment, cyan light, subtle warm copper accents, realistic materials and reflections, shallow depth of field only when appropriate. End on a cyan geometric energy core matching a futuristic orbital portfolio. No logos, no invented readable text, no flashing lights, no cartoon styling. Compose for a 16:9 landscape film with important subjects visible in the central safe area. Silent soundtrack. Exact final playback duration 13 seconds.

## Integración prevista
- Al entrar, abrir diálogo con video local MP4 H.264, muted, autoPlay, playsInline, sin loop.
- Cerrar al alcanzar 13 segundos de reproducción o ended; revelar la página existente.
- No contar descarga/buffering como tiempo reproducido.
- Botón Saltar y Escape disponibles; restaurar foco sin saltos.
- Si falla carga o autoplay, permitir entrar sin bloquear.
- Respetar preferencia de movimiento reducido; reproducción voluntaria alternativa.
- Validar duración real, escritorio/móvil, carga lenta, error de archivo, salto y cierre automático.
- Confirmar créditos/coste real del proveedor antes de generar; no hay presupuesto autorizado.

## Implementación con código — estado actual
El usuario autorizó sustituir el video por una animación procedimental. EngineeringCinema.tsx utiliza Three.js/WebGL y geometría creada por código; no usa MP4, IA generativa, créditos ni activos remotos. Cinco estaciones: PCB con chip y capacitores, osciloscopio, brazo robótico con controlador, antena y núcleo final. Materiales Standard metálicos e iluminación cian; es una primera versión 3D estilizada, no hiperrealismo cinematográfico.

Se abre automáticamente en cada entrada/carga, salvo preferencia de movimiento reducido. Cierra 13 segundos después de inicializar la escena. Iniciar/Reproducir secuencia permiten repetirla. Saltar y Escape cierran y devuelven foco al disparador; al cerrar se elimina canvas y se liberan geometrías/materiales y renderer. Si WebGL o import falla, muestra salida breve y cierra. Reduced motion manual muestra escena estática. Sin audio.

Validación: build de producción y TypeScript aprobados. Navegador confirmó apertura automática, cierre tras ventana de 13s, canvas eliminado y Escape con foco restaurado. Captura outputs/intro-3d.jpg. No medidos FPS físicos ni pruebas reales iOS. Preview localhost3000.

## Mejora profesional de la introducción
Se separó ingenieríaWorld.ts como constructor procedimental, cargado bajo demanda. Nuevos detalles: encapsulado con esquinas redondeadas y pines SMD, pistas y serigrafía generadas por CanvasTexture, resistencias, headers, USB, capacitores, tornillos; osciloscopio con pantalla iluminada, cuadrícula, escala, mandos, conectores y cable; robot con rodamientos, carcasa, muñeca y pinza; antena parabólica de revolución con soportes y receptor. Estética conservada navy/cian/cobre.

Materiales PBR, entorno de estudio PMREM/RoomEnvironment, sombras PCF 1024 y superficies de laboratorio en lugar de cuadrícula. Cámara por planos con deriva suave y fundidos de 180ms, evitando recorridos vacíos entre equipos. Solo estación actual visible; DPR limitado (1.25 móvil / 1.5 escritorio). Página orbital pausada detrás del diálogo. Temporizador y progreso comparten reloj de 13 segundos desde primera imagen renderizada. Hay límite de carga de 8 segundos y salida por fallo. Sin MP4 ni assets remotos.

Validación: build/TypeScript aprobados; apertura observada y consola sin errores en revisión. Móvil 390x844: canvas390, contenido375, botón Saltar funcional y canvas eliminado. Reduced motion inspeccionado en fuente, no emulado. FPS de dispositivo físico no medidos. Capturas intro-3d-profesional.jpg e intro-antena.jpg. Sigue siendo una escena procedimental, no una filmación fotorrealista.

## Materiales naturales y música ambiental
La última revisión reduce el aspecto uniforme: mapas lineales de rugosidad/bump procedimentales para aluminio cepillado, polímeros y máscara de PCB; luz principal cálida y relleno menos saturado; pistas bajo máscara verde y vías metalizadas; capacitores de tres tamaños con impresión técnica, y borde enrollado de la antena. Los modelos continúan siendo procedimentales; no afirmar calidad fotográfica o exactitud de esquema electrónico.

cinemaSound.ts genera una composición ambiental original con Web Audio: tres acordes de sintetizador y arpegio a 72 BPM con eco, filtro y compresor. No hay pista externa ni licencias de terceros. El botón Activar música requiere clic, pasa a Silenciar música y tiene aria-pressed; solo habilitado cuando la escena está lista. No se recuerda consentimiento ni se intenta iniciar sonido automáticamente. Se ajusta la duración al tiempo restante de intro, aplica entrada/salida gradual y libera el AudioContext al silenciar o desmontar. Si el audio falla, informa Audio no disponible.

Pruebas: build y TypeScript aprobados. Activar/Silenciar comprobados en escritorio; activar y saltar en viewport390, sin desbordamiento horizontal. Escape comprobado; consola sin errores. Se verificó resolución de AudioContext.resume y estado UI, no escucha instrumental ni medición acústica. FPS físicos/iOS siguen sin medir. Captura outputs/intro-materiales-musica.jpg. El bloqueo de audio automático se documenta según MDN: https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Autoplay .
