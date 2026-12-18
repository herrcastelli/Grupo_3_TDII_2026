# Informe de Laboratorio — AFP N°8 (LAB)

**Carrera:** Ingeniería Electrónica
**Asignatura:** Técnicas Digitales II
**Año:** 2026
**Grupo N°:** 3

**Alumnos:**

- Plaate Iván — leg. 57363
- Propato De Castelli Hernán — leg. 48834
- Iratchet Franco — leg. 48346
- Molina Angel — leg. 48396

**Profesor:** Ing. Rubén Darío Mansilla — **ATTP:** Ing. Lucas Abdala

**Fecha de inicio:** 14/12/2026 — **Fecha de presentación:** 16/12/2026

---

## 1. Alcance y descripción del trabajo desarrollado

Objetivo: implementar, integrar y evaluar en laboratorio el sistema de **alarma ambiental con acceso Bluetooth** diseñado en las AFP previas, sobre plataforma **NUCLEO-STM32F429ZI**. El sistema integra: sensor de gas MQ-9 (ADC), barrera IR HW-201 (GPIO), display LCD 16x2 vía expansor I²C PCF8574, módulo de radio Bluetooth (puente UART↔BLE) y módulo de relés HL-52 para la sirena y el extractor.

El firmware implementado en la AFP N°7 — ocho drivers propios en `Drivers/API` más la MEF de la alarma — se flasheó por ST-LINK y se verificó cada interfaz de hardware por etapas, siguiendo el plan de conexionado del diseño.

## 2. Elementos e instrumental utilizado

| Elemento | Detalle |
|---|---|
| Placa de desarrollo | NUCLEO-F429ZI (STM32F429ZITx, Cortex-M4F) |
| Sensor de gas | MQ-9 en placa MH (salidas AO/DO, LM393) |
| Sensor de intrusión | HW-201 barrera IR por reflexión (emisor+receptor integrados) |
| Display | LCD 16x2 + adaptador I²C PCF8574 |
| Comunicación | Módulo Bluetooth serie (puente UART↔BLE, ver §5) |
| Potencia | Módulo HL-52 (2 relés SRD-05VDC-SL-C) + fuente ATX (rails 5V/12V) |
| Cargas | Buzzer (sirena, 5V) y motor DC (extractor, 12V) |
| Instrumental | Multímetro, protoboard, resistencias 10k, cables Dupont |
| Software | STM32CubeIDE + STM32CubeProgrammer CLI (flasheo ST-LINK) |
| Consola debug | VCP del ST-LINK (USART3, 115200 baud) |
| Cliente BT | App BLE de terminal (LightBlue, iOS) |

## 3. Metodología del ensayo

El armado se realizó **por etapas, una interfaz a la vez**, midiendo con el multímetro antes de conectar cada señal al MCU (regla: el pin del micro es lo último que se conecta). Como instrumento de diagnóstico adicional se agregaron al firmware dos bloques temporales protegidos por `#define`, que reportan por la consola VCP:

- `LCD_SCAN`: recorre el espacio de direcciones I²C (`HAL_I2C_IsDeviceReady`), reporta qué direcciones responden ACK, y ejecuta una **recuperación de bus** (9 pulsos de SCL como GPIO + STOP) cuando el flag BUSY queda trabado.
- `BT_RESCUE`: envío de comandos AT de fábrica a 38400 baud (reservado para módulos HC-05 clásicos; resultó innecesario, ver §5).

## 4. Resultados obtenidos — mediciones por interfaz

### 4.1 Programación (ST-LINK)

- Firmware compilado (~30 KB) y flasheado por `STM32_Programmer_CLI` con descarga verificada. ✅

### 4.2 Comunicación Bluetooth — verificada bidireccional ✅

| Prueba | Resultado |
|---|---|
| Descubrimiento y emparejamiento | El módulo aparece como `HC-05`; conexión BLE estable (LED fijo al conectar) |
| Notificación automática de la MEF | `SISTEMA LISTO - DESARMADO` tras el precalentamiento (15 s) |
| Comando `STATUS` | Respuesta `ESTADO: DESARMADO \| GAS: 1321` (1321 = PA0 flotante sin sensor) |
| Comando `ARM` | Cambio de estado a ARMADO, LED azul (LD2) encendido, notificación `SISTEMA ARMADO` |

Parámetros: UART5 @ 9600 baud, PC12 (TX)→RXD, PD2 (RX)←TXD, sin adaptación de niveles (lógica 3.3 V nativa).

### 4.3 Display LCD por I²C — verificado ✅

- Scanner I²C: **ACK en dirección 0x27** (la prevista en el firmware).
- `lcdInit` exitoso; el display muestra el estado de la MEF y `Gas:####` refrescando cada 500 ms.
- Bus: PB9 (SDA) / PB6 (SCL), pull-ups del backpack a 5 V, pines FT — sin adaptación.

### 4.4 Sensor de gas MQ-9 — cadena analógica medida ✅

| Medición | Valor |
|---|---|
| AO del módulo en aire limpio (directo) | **530 mV** |
| Punto medio del divisor 10k/20k en PA0 | **343 mV** (teórico 530×0.667 = 353 mV; dif. <3%) |
| Lectura del ADC en display | **409** cuentas banco / **464** cuentas en maqueta (deriva del calentador según montaje) |

### 4.5 Barrera IR HW-201 — verificada ✅

Alimentación a **3.3 V** obligatoria (PA4 es TTa, no tolera 5 V): VCC→CN8-7, GND→común, OUT→PA4 (CN7-17/D24).

| Medición | Valor |
|---|---|
| OUT sin obstrucción | **3.26 V** (HIGH) |
| OUT con objeto frente al sensor | **76 mV** (LOW) → **activo-baja** |
| Calibración de distancia | Preset del módulo ajustado hasta detección confiable a ~10 cm |

La polaridad medida exigió invertir la lógica en `main.c` (`.intruso = !readButton_GPIO(barreraIR)`). Disparo de alarma en estado ARMADO **verificado**; en DESARMADO la barrera no dispara (correcto por diseño de la MEF).

### 4.6 Relés HL-52 + cargas — verificado ✅

| Punto | Resultado |
|---|---|
| Jumper JD-VCC | **El módulo no lo trae** (solo VCC/IN1/IN2/GND) → la opción aislada del diseño no aplica |
| Solución adoptada | PF7/PF8 configurados **open-drain** (`GPIO_MODE_OUTPUT_OD`): en reposo el GPIO queda en alta impedancia (0 V residual sobre el opto → OFF limpio); activo hunde a GND. Ambos pines son FT |
| Cableado | VCC→5V, GND→común, IN1→PF7, IN2→PF8; COM→+5V→NO→carga→GND |
| Nivel activo | Bajo (confirmado por LED onboard y carga real) |
| Buzzer | **Activo y polarizado** — en polaridad inversa tenía 4.6 V entre bornes pero no sonaba; invertir cables lo resolvió |
| Cargas cruzadas | Sirena y motor quedaron en los relés opuestos al diseño → corregido **por firmware** intercambiando los pines en `actuadoresInit` (cableado intacto) |

Comportamiento MEF verificado con cargas reales: en ALARMA actúan sirena **y** extractor; `SILENCE` apaga solo la sirena; `DESARM` apaga todo.

### 4.7 Calibración de `GAS_UMBRAL` — medida en maqueta ✅

Mediciones con el sistema montado en la maqueta, estímulo = algodón con alcohol en el piso (~12 cm del sensor):

| Medición | Valor |
|---|---|
| Aire limpio | **464** cuentas |
| Pico con alcohol | **2679** cuentas |
| **Umbral adoptado** | **1200** (~2.6× sobre baseline para absorber deriva del MQ-9; ~45% del pico medido → dispara con estímulos más débiles) |

### 4.8 Secuencias funcionales completas — verificadas ✅

| Secuencia | Resultado |
|---|---|
| `ARM` | Estado ARMADO + tono de confirmación (2 pitidos × 80 ms por el relé de sirena) |
| Barrera en ARMADO → `SILENCE` → `DESARM` | ALARMA → sirena off/motor sigue → DESARMADO + tono largo (400 ms) |
| Gas → `SILENCE` → `DESARM` con gas presente | **`NO DESARMA: GAS PRESENTE`** — la MEF rechaza el desarmado hasta ventilar (regla de seguridad verificada) |
| Comandos en ráfaga | Todos atendidos sin delay tras migrar el RX a interrupción (ver D9) |

## 5. Análisis de discrepancias

Durante la integración se encontraron **cuatro discrepancias relevantes**, todas diagnosticadas y resueltas:

**D1 — El módulo "HC-05" no es un HC-05 clásico.** El módulo comprado como HC-05 resultó ser un **clon BLE** (familia JDY-31/HM-10): Windows lo enumera como dispositivo Bluetooth LE (`BTHLE\Dev_a6d43286e794`) con servicios GATT 0x1800/0x1801/**0xFFE0**. Consecuencias: no expone perfil SPP → Windows nunca le crea puerto COM; iOS no lo muestra en Ajustes→Bluetooth; el procedimiento de modo-AT por botón no aplica.
- *Impacto*: ninguno sobre el diseño — el módulo es puente transparente UART↔BLE; el driver `API_Bluetooth` funciona sin cambios. El cliente correcto es una app de terminal BLE, no un puerto COM clásico.

**D2 — El bus I²C no respondía (0 dispositivos, bus "ocupado").** Causa raíz 1: el LCD estaba alimentado por fuente externa **sin GND común con la placa** — las señales no tenían referencia compartida. Corrección: unión de tierras (regla del diseño: todas las fuentes comparten GND).

**D3 — SCL cableado en el borne equivocado (CN7-13 en vez de CN10-13).** Síntoma engañoso: el multímetro medía 5 V en la línea (el pull-up del backpack a través del cable) mientras el MCU leía el pin en 0 — el pin físico no era PB6. El diagnóstico `SDA/SCL` por VCP permitió separar el nivel real del pin del estado del bus. Corrección: SCL reubicado a CN10-13 (D26).

**D4 — Flag BUSY del periférico I²C trabado por falso START al arrancar.** Resuelto con la rutina de recuperación de bus (9 pulsos SCL + STOP + reset del periférico) incorporada en el scanner de diagnóstico.

**D5 — La barrera HW-201 no detectaba nada a 3.3 V hasta calibrar el preset.** Con VCC=3.3 V la salida quedaba fija en HIGH: la sensibilidad de fábrica estaba fuera de rango para esa tensión de alimentación. Girando el preset del módulo la detección quedó estable. Además la polaridad medida (LOW=detección) era la inversa a la supuesta en el firmware → se corrigió la lógica de `.intruso`.

**D6 — El HL-52 no tiene jumper JD-VCC.** La opción de aislamiento prevista en el diseño (VCC opto=3.3V separado de bobinas=5V) no existe en este módulo. Con VCC=5V, un GPIO push-pull en 3.3V deja ~1.7V residuales sobre el optoacoplador → riesgo de relé medio-activado. Solución: GPIOs en **open-drain**, que en reposo dejan la entrada flotando hacia 5V (0V sobre el opto).

**D7 — Buzzer polarizado confundido con piezo pasivo.** Al no sonar con 4.6V medidos se sospechó un elemento pasivo (que requeriría PWM); la causa real era la **polaridad invertida** — el buzzer activo solo suena en un sentido.

**D8 — Cargas cruzadas entre relés.** El buzzer quedó físicamente en IN2 y el motor en IN1 (verificable por `SILENCE`, que apagaba el motor en vez de la sirena). Corregido por firmware intercambiando los pines en `actuadoresInit` — cero recableado; los nombres CubeMX de los pines quedaron documentados como invertidos respecto a la función física.

**D9 — Comandos BT perdidos / latencia de ~30 s entre comandos.** Doble causa raíz: (a) el parser solo despachaba al recibir `\r`/`\n` y la app BLE en modo texto no envía terminador → se agregó despacho por silencio de línea (150 ms); (b) la recepción por polling de **1 byte por iteración del lazo** perdía bytes por overrun cada vez que una sección ocupaba el lazo (envíos BT ~20 ms, LCD, ADC) → los comandos llegaban rotos y nunca se despachaban. Solución definitiva: recepción por **interrupción** (UART5 IRQ + `HAL_UART_RxCpltCallback`, con re-armado en `HAL_UART_ErrorCallback`), sin depender del ritmo del lazo. Tras el cambio los comandos en ráfaga responden todos.

## 6. Correcciones realizadas

| Discrepancia | Corrección aplicada | Resultado final |
|---|---|---|
| D1 módulo BLE | Documentación y pruebas migradas a app BLE terminal; firmware sin cambios | Enlace verificado ✅ |
| D2 GND común | Unión de GND fuente externa ↔ placa | Bus I²C operativo |
| D3 borne equivocado | SCL → CN10-13 (D26) | ACK en 0x27 |
| D4 BUSY trabado | Rutina de recuperación de bus (9 pulsos + STOP) | `lcdInit` OK, display funcional |
| D5 barrera sin detección / polaridad | Calibración por preset + inversión de `.intruso` en main | Disparo verificado en ARMADO |
| D6 sin jumper JD-VCC | PF7/PF8 en open-drain | Relés OFF limpio en reposo, ambos canales operativos |
| D7 buzzer polarizado | Inversión de cables de la carga | Sirena sonora ✅ |
| D8 cargas cruzadas | Intercambio de pines en `actuadoresInit` | Sirena→PF8, ventilador→PF7 según diseño |
| D9 comandos BT perdidos | Despacho por silencio de línea (150 ms) + **RX por interrupción** | Comandos en ráfaga sin pérdidas ✅ |

Además se corrigió un defecto del propio diagnóstico: `HAL_UART_Receive` con tamaño fijo descartaba respuestas AT cortas — reemplazado por `HAL_UARTEx_ReceiveToIdle`.

## 7. Trabajo restante / observaciones

- Todas las interfaces quedaron verificadas con cargas reales y el sistema montado en la maqueta.
- En la versión final entregada se retiraron de `main.c` los bloques de diagnóstico `BT_RESCUE` y `LCD_SCAN` (usaban HAL directo y pines literales; se conservaron durante el desarrollo por decisión del grupo).
- Observación: el `GAS:` de ~1321 con PA0 flotante (sin sensor) queda **bajo el umbral** por casualidad — conviene no dejar PA0 sin conectar en el producto final.
- Observación: al desexcitar el relé se detectó una caída puntual del vínculo BLE (posible pico en el rail de 5V compartido con las bobinas). Mitigación sugerida: alimentar el módulo BLE desde el regulador de la placa (CN8-9) y/o capacitor 100-470 µF + 100 nF en sus pines de alimentación.
- Funcionalidad agregada durante el ensayo (no prevista en el diseño original): tonos de confirmación acústica por transición de estado (ARM = 2×80 ms, DESARM = 1×400 ms) generados accionando el relé de sirena con una mini-MEF no bloqueante — sonido distintivo sin hardware adicional.

## 8. Conclusiones

El sistema quedó **integrado y verificado de punta a punta**: comunicación BLE bidireccional con comandos en ráfaga, display I²C @0x27, cadena analógica del MQ-9 calibrada con datos reales (`GAS_UMBRAL`=1200 sobre baseline 464/pico 2679), barrera IR activo-baja a 3.3V, y etapa de potencia con ambos relés accionando las cargas reales en la secuencia completa ARM → ALARMA → SILENCE → DESARM, incluida la regla de seguridad que rechaza el desarmado con gas presente.

Las nueve discrepancias encontradas fueron **todas de integración física o de detalle de implementación** — ninguna invalidó el diseño — y quedaron documentadas con su diagnóstico y corrección. Particularmente ilustrativas fueron: la correcta lectura de niveles lógicos reales antes de conectar (PA4 TTa), la adaptación del firmware a un módulo de relés sin la opción prevista (open-drain), y la migración del RX serie a interrupción al evidenciarse pérdida de bytes bajo carga del lazo — un caso real de la tensión entre polling cooperativo y eventos asíncronos que justifica la arquitectura por drivers del proyecto.
