# Fases y pruebas

1. Diseño: Órbita seleccionada y promovida a portada; Solar/Vector retirados del código, capturas históricas conservadas.
2. Intro/scroll: intro voluntaria, escena orbital CSS y profundidad por scroll compatible implementadas; recorrido 3D completo pendiente.
3. Secciones: categorías y estados vacíos; contenido real, habilidades, CV y rutas pendientes.
4. Laboratorio: osciloscopio funcional; RLC/Bode/polos y ceros pendientes.
5. CMS: autenticación, autorización, datos, archivos y panel pendientes.
6. NEXUS/audio: respuestas locales estructuradas; proveedor y música pendientes.
7. Optimización/publicación: validación parcial; despliegue pendiente.

## Validación de la promoción Órbita

- TypeScript: pasó.
- Compilación final de producción: npm run build aprobado, incluido TypeScript, tras la corrección de foco de la intro.
- Navegador: pausa global detiene anillos y estrellas; energía cambia estado; Escape cierra intro y devuelve foco.
- Señal triangular a 4 Hz: controles y gráfica verificados.
- NEXUS explica el osciloscopio mediante respuesta local.
- Portada fuera de pantalla: clase scene-resting verificada.
- Consola: sin errores observados.
- Movimiento reducido: reglas CSS y condición de puntero definidas; emulación específica pendiente.
- FPS y dispositivos físicos: no perfilados.
- Lint pendiente de configurar; formularios externos, permisos y backend no implementados ni probados.

Validación histórica: npm audit inicial sin vulnerabilidades reportadas y vista de 390 px inspeccionada. Estas observaciones corresponden a fases anteriores; repetir adaptación y audit al cerrar la entrega vigente. No hay WebGL ni audio.

