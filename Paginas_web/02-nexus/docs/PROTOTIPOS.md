# Historial de direcciones cinematográficas

El usuario eligió **Órbita** y pidió aumentar su animación manteniendo el estilo. La dirección se promovió a la portada /. /prototypes redirige a /. El selector y las implementaciones Solar/Vector fueron retirados; se conservan capturas como evidencia histórica.

Vista final local: http://127.0.0.1:3000/. Puerto 3001 reservado temporalmente al desarrollo. Ninguna URL local constituye despliegue.

## Exploración original

| Dirección | Composición | Movimiento histórico |
|---|---|---|
| Órbita · elegida | Autor, espacio marino y núcleo cian | Anillos 17/22/30 s, satélites 35 s, núcleo 6 s |
| Solar · histórica | Marfil, naranja y circuito editorial | Disco 18 s, pulsos 6 s, flujo 2 s |
| Vector · histórica | Negro verdoso, lima y consola de señal | Barrido 6 s, cinta 25 s |

Solar era ilustración de circuito, sin simulación eléctrica. Vector era generador ideal ilustrativo, sin hardware. Atajos 1/2/3, flechas, R y consulta ?v pertenecían al selector histórico y ya no operan en la portada.

## Órbita vigente

Se sumaron atmósfera (20 s), 24 estrellas con ciclos de 5–9 s, órbitas interiores (14/19 s), barrido del núcleo (5 s), pulso al energizar (1,2 s), paquetes de conexión (8 s; desfases −2,6/−5,2 s), planos de conexión (18/25 s), satélite de conexión (16 s), barrido del instrumento (7 s), órbitas del autor (30 s), baliza (5 s; desfase −2,5 s) y órbitas de intro (8 s). Secciones aparecen una vez en 800 ms, titular en 1 s, respuesta de categoría en 180 ms. La intro conserva entrada de titular compartida de 1,2 s.

Inclinación con puntero compatible: transición 300 ms y límites ±8°/±10°. Controles: transición 180 ms; elevación al hover y escala 0,97 al presionar. Profundidad por scroll compatible: traslación de 80 px y escala a 0,88 durante salida, con composición estática de respaldo.

Pausa global detiene ciclos CSS y restablece inclinación; apagado del núcleo detiene su geometría central sin apagar la atmósfera. IntersectionObserver pone la escena en reposo fuera de pantalla. Movimiento reducido desactiva animaciones y transiciones, inclinación y barrido. A 650 px se ocultan la mitad de estrellas, satélites externos, segunda atmósfera y órbita interior secundaria; núcleo de 290 px y secciones apiladas.

Tokens actuales en DESIGN.md; muestras y duraciones en .impeccable/design.json. La documentación no afirma aprobación integral de skills. Typecheck y controles clave verificados; compilación final aprobada, movimiento reducido no emulado y FPS físicos no medidos. Sin música, WebGL, base de datos ni publicación.

