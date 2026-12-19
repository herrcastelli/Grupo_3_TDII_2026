# Arquitectura

Next.js App Router + React + TypeScript; versiones concretas en package.json y lockfile. CSS nativo, fuentes locales empaquetadas con @fontsource.

- app/layout.tsx: idioma español, metadatos y estilos globales.
- app/page.tsx: importa OrbitExperience, orbit.css, Space Grotesk e IBM Plex Mono.
- components/OrbitExperience.tsx: escena, navegación, energía, pausa, categorías, intro modal y secciones.
- components/orbit.css: paleta y composición Órbita, efectos CSS y adaptación.
- components/LabTools.tsx: Scope y Nexus, preservados al promover Órbita.
- app/globals.css: base compartida y estilos del instrumento, asistente y dialog.
- app/prototypes/page.tsx: redirección a /. Se retiró el código de las variantes Solar y Vector.

Estado de interfaz en React. No hay persistencia de negocio ni servicios externos. Al cerrar la intro se escribe nexus-intro=seen en sessionStorage; la portada actual abre la intro solo a petición, sin lectura automática de esa marca.

IntersectionObserver revela secciones una vez con umbral 0,12 y observa la portada con umbral 0 para pausar la escena cuando queda fuera de pantalla. La inclinación se limita a ±8° en X y ±10° en Y y requiere hover y ausencia de preferencia por movimiento reducido. No hay temporizadores JavaScript de animación: los ciclos son CSS. La profundidad por scroll usa animation-timeline:view() dentro de @supports; sin soporte permanece la composición base.

## Señales y NEXUS

Ventana temporal t=i/600 segundos, i entre 0 y 600. Sinusoidal: A sin(2πft). Cuadrada: A signo(sin(2πft)), +A en cero. Triangular: A (2/π) asin(sin(2πft)). Escala de 65 píxeles por voltio y 600 píxeles por segundo, coordenadas redondeadas a cuatro decimales. Frecuencia de 1 a 12 Hz; amplitud de 0,1 a 1,3 V, paso 0,1. Son señales ideales calculadas, sin hardware ni aliasing simulado. NEXUS clasifica consultas mediante expresiones regulares y responde con datos públicos locales; no es un modelo generativo conectado.

## Evolución pendiente

Separar lib/electronics, lib/nexus, services/projects y endpoints de servidor cuando existan esas funciones. Three.js/React Three Fiber y un motor de scroll quedan por decidir; GSAP, Motion y Lenis no están instalados. Supabase y hosting están planificados, sin proyecto ni credenciales configurados.
