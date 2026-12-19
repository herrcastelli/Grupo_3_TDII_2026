---
name: NEXUS · Órbita
description: Laboratorio de conexiones orbital de Hernán Castelli
colors:
  orbit-bg: "#030a16"
  orbit-ink: "#ecf6ff"
  orbit-accent: "#54e2fb"
  orbit-muted: "#9baec9"
  orbit-cta: "#d8f8ff"
  orbit-surface: "#061221"
  orbit-warm: "#ffd29a"
  signal: "#00d9ff"
typography:
  display:
    fontFamily: "Space Grotesk, sans-serif"
    fontSize: "clamp(64px,7.6vw,96px)"
    fontWeight: 500
    lineHeight: 0.98
    letterSpacing: "-.04em"
  headline:
    fontFamily: "Space Grotesk, sans-serif"
    fontSize: "clamp(36px,5vw,70px)"
    fontWeight: 500
    lineHeight: 1.05
    letterSpacing: "-.04em"
  body:
    fontFamily: "Space Grotesk, sans-serif"
    fontSize: "16px"
    lineHeight: 1.6
  label:
    fontFamily: "IBM Plex Mono, monospace"
components:
  button-primary:
    backgroundColor: "{colors.orbit-cta}"
    textColor: "{colors.orbit-bg}"
    padding: "16px 25px"
  category-active:
    backgroundColor: "{colors.orbit-accent}"
    textColor: "{colors.orbit-bg}"
    padding: "12px 16px"
---

# Design System: NEXUS

## Overview

**Creative North Star: "Laboratorio de conexiones"**

Órbita es la dirección elegida para NEXUS. Electrónica y experimentación se expresan como planos orbitales, luz cian y conexiones en un espacio marino profundo. El nombre del autor domina; la geometría acompaña el recorrido y los controles permiten explorar señales.

El usuario pidió más animación consistente con este estilo. Los ciclos lentos aportan profundidad y continuidad; el estado de energía y los controles responden con movimientos breves. El contenido y las operaciones siguen disponibles al pausar o solicitar movimiento reducido.

**Key Characteristics:**
- Espacio marino, luz cian y geometría orbital.
- Titulares amplios y lecturas técnicas monoespaciadas.
- Movimiento continuo controlable y respuestas breves de estado.

## Colors

El frontmatter registra los valores normativos. Cian orbital guía categorías, foco y geometría. Tinta clara y tono apagado distinguen información principal y contexto; la acción del hero usa cian pálido. Superficie del instrumento y fondo marino crean capas oscuras. La señal preserva el cian original del laboratorio; satélites cálidos aportan un acento pequeño. Gradientes y transparencias locales completan la luz en orbit.css.

**The Orbit Rule.** Mantener Órbita como identidad vigente; Solar y Vector son referencias históricas con capturas conservadas.

## Typography

Space Grotesk local para titulares y cuerpo; IBM Plex Mono local para lecturas, logo secundario y controles técnicos. Peso de titular 500 y tracking compacto. En móvil el titular pasa a clamp(49px,12vw,74px), encabezados a 42 px y contacto a 36 px. Descripciones de sección usan longitud de 38–52ch; biografía hasta 45ch.

## Layout

Portada superpuesta: texto a la izquierda, núcleo desplazado a la derecha en escritorio. Márgenes de secciones de 7%; navegación de 5%. Portada de altura de ventana menos 85 px, mínimo 720 px y máximo 1100 px. Proyectos y autor usan dos columnas; laboratorio ocupa el ancho disponible. Adaptación en 1100, 1000, 900 y 650 px; controles del instrumento se apilan a 600 px desde globals.css. A 650 px la portada mide 790 px y el núcleo 290 px; se reducen partículas y capas. El asistente permanece fijo y su panel se limita al ancho móvil disponible.

## Elevation & Depth

Perspectiva CSS de 1100 px, anillos en planos rotados, luz radial y brillo del núcleo construyen profundidad. El instrumento usa separación tonal y borde sin sombra. NEXUS conserva sombra de separación. Profundidad por scroll compatible mueve el conjunto 80 px y lo reduce a escala 0,88 durante la salida; permanece estático si el navegador no soporta la función. Sin WebGL.

## Shapes

Botones y paneles rectangulares; círculos, elipses y núcleo cuadrado rotado articulan el mundo. Evitar extender la geometría orbital a controles cuya función exige lectura directa. No hay selector de cápsula vigente.

## Components

Navegación con anclas, enlace para saltar contenido y pausa global. Categorías con aria-pressed y estado vacío; laboratorio con rangos de frecuencia/amplitud y selector de onda; NEXUS con entrada etiquetada y respuestas locales. Intro dialog voluntaria, cierre por Escape y retorno de foco. Energía genera pulso de 1,2 s al activar y reposo de geometría central al apagar.

Controles usan transición de 180 ms; inclinación 300 ms; apariciones de sección 800 ms. Anillos 17/22/30 s, satélites 35 s, núcleo 6 s; nuevos ciclos entre 5 y 30 s según efecto, detallados en docs/PROTOTIPOS.md y el sidecar. Pausa global detiene ciclos y restablece inclinación; la escena se pausa fuera de pantalla. Movimiento reducido elimina animación y transición. FPS no medidos; preferencia reducida definida, emulación pendiente.

**The Motion Rule.** Cada nuevo efecto debe respetar pausa, movimiento reducido y legibilidad de los controles.

## Do's and Don'ts

### Do:
- **Do** conservar contenido verdadero y estados vacíos para proyectos pendientes.
- **Do** mantener controles de teclado, pausa y alternativa de movimiento reducido.
- **Do** ampliar el movimiento con planos orbitales y conexiones coherentes con Órbita.

### Don't:
- **Don't** presentar la vista local como despliegue público.
- **Don't** inventar biografía, proyectos ni mediciones de rendimiento.
- **Don't** recuperar el selector o paletas históricas como identidad vigente sin nueva instrucción.
