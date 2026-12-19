Universidad Tecnológica Nacional

Facultad Regional Tucumán · Ingeniería Electrónica

# TÉCNICAS DIGITALES II

# Alarma ambiental

## Detección de intrusión y gas con operación por Bluetooth

## sobre STM32F429ZI

**Grupo 3 · Comisión 4R1**

Plaate, Iván Alexander — leg. 57363
Propato De Castelli, Hernán — leg. 48834
Iratchet, Franco — leg. 48346
Molina, Angel — leg. 48396

Docente: Ing. Rubén Darío Mansilla

Tucumán, diciembre de 2026

---

## INFORME DE PROYECTO FINAL — Resumen e índice

El sistema protege un ambiente contra dos riesgos simultáneos: **intrusión**, detectada por una barrera infrarroja de perímetro, y **presencia de gases combustibles / monóxido de carbono**, medida por un sensor MQ-9 con salida analógica conectada al ADC del microcontrolador. Una placa NUCLEO-F429ZI coordina ambas entradas, informa el estado en un LCD, acciona una sirena y un extractor por relés, y se opera desde un celular por Bluetooth LE o con el botón local. El conjunto se montó sobre una maqueta MDF que simula una habitación con la central adosada a la pared.

**Contenido**

```
1.1 Objetivos y arquitectura del sistema ................................. 3
1.2 Esquema eléctrico y conexionado .................................... 3
1.3 Componentes y construcción ......................................... 4
1.4 Canal de gas MQ-9 .................................................. 5
1.5 Barrera infrarroja HW-201 .......................................... 5
1.6 Etapa de potencia HL-52 ............................................ 6
2.1 Código fuente del proyecto ......................................... 7
2.2 Organización de los módulos ........................................ 7
2.3 Filosofía de programación empleada ................................. 8
2.4 Máquina de estados de la alarma .................................... 9
2.5 Periféricos y configuración ........................................ 9
2.6 Salidas locales y confirmación acústica ............................ 10
3.1 Ensayo por interfaz ................................................ 11
3.2 Calibración del umbral de gas ...................................... 11
4.1 Diagnóstico y soluciones de integración ............................ 12
5 Alcance del prototipo y trabajo futuro ............................... 14
6.1 Código de referencia ............................................... 15
6.2 Fragmentos del firmware ............................................ 15
6.3 Video de funcionamiento y presentación ............................. 16
7 Documentación técnica y bibliografía ................................. 16
```

---

# 1 / HARDWARE

## 1.1 Objetivos y arquitectura del sistema

El objetivo fue implementar una alarma ambiental que detecte en paralelo el corte de una barrera infrarroja de perímetro y la presencia de gas combustible, advertir localmente (LCD, LEDs, sirena y extractor) y operarse en forma remota por Bluetooth. La propuesta inicial, presentada como AFP N°6, definió los requisitos mínimos; la sección 5 compara esos requisitos con el prototipo construido.

![Diagrama de bloques del sistema](diagrama_bloques.svg)

*Figura 1. Bloques del prototipo. Las flechas indican el sentido de cada señal y la tecnología del enlace.*

La **máquina de estados** de la alarma tiene cuatro estados: INICIANDO → DESARMADO ⇄ ARMADO → ALARMA. La barrera solo dispara alarma con el sistema armado; el gas dispara siempre, porque es un riesgo permanente.

![MEF de la alarma](diagrama_mef.svg)

*Figura 2. Máquina de estados de la alarma. Las reglas se detallan en §2.4.*

## 1.2 Esquema eléctrico y conexionado

| Módulo | Terminales | Placa y conector físico |
|---|---|---|
| MQ-9 (gas) | VCC / GND / AO | 5 V ATX / masa común / **divisor 10k+20k** → PA0 en CN10-29 |
| HW-201 (barrera) | VCC / GND / OUT | **3,3 V en CN8-7** / masa común / PA4 en CN7-17 |
| LCD + PCF8574 | VCC / GND | 5 V en CN8-9 / masa común |
| LCD + PCF8574 | SCL / SDA | PB6 en CN10-13 / PB9 en CN7-4 |
| Módulo BLE | VCC / GND | 5 V ATX / masa común (lógica 3,3 V) |
| Módulo BLE | RXD / TXD | PC12 (TX) en CN8-10 / PD2 (RX) en CN8-12 |
| HL-52 (relés) | VCC / GND / IN1 / IN2 | 5 V ATX / masa común / PF7 en CN9-26 / PF8 en CN9-24 |
| Buzzer / motor | COM→NO | COM a +5 V ATX, NO a la carga, carga a masa |
| Botón USER | — | PC13 (integrado en la placa) |

*CNx-y significa conector CNx, pin y. La ubicación física se tomó de la tabla 17 del manual UM1974 [1].*

**Alimentación y niveles de señal.** La fuente ATX provee 5 V y 12 V con masa común para todo el sistema — la placa y todos los módulos comparten GND (su ausencia fue la primera falla encontrada, §4.1). El bus I²C opera a 100 kHz con los pull-ups del backpack a 5 V (PB6/PB9 son pines FT, toleran 5 V). La UART del módulo BLE trabaja a 3,3 V nativa. PA4 es TTa — no tolera 5 V — por lo que la barrera se alimenta a 3,3 V.

![Conexionado del sistema](diagrama_conexionado.svg)

*Figura 3. Plano de conexiones. Los colores identifican la función de cada cable.*

## 1.3 Componentes y construcción

| Componente | Cant. | Función en el prototipo |
|---|---|---|
| NUCLEO-F429ZI | 1 | Coordinación de entradas, MEF y salidas |
| MQ-9 en placa MH | 1 | Sensor de gas con salida analógica (AO) y digital (DO, no usada) |
| HW-201 | 1 | Barrera IR por reflexión para detección de intrusión |
| LCD 1602 + PCF8574 | 1 | Indicación local de estado y nivel de gas por I²C |
| Módulo BLE (clon JDY-31) | 1 | Puente UART↔BLE para comandos y telemetría |
| HL-52 (2 relés SRD-05VDC) | 1 | Conmutación de las cargas de potencia |
| Buzzer activo 5 V | 1 | Sirena de la alarma y tonos de confirmación |
| Motor DC con reductor | 1 | Extractor de aire en alarma |
| Fuente ATX | 1 | Rails 5 V/12 V con masa común |
| Resistencias 10 kΩ / 20 kΩ | 1 c/u | Divisor de tensión de la señal de gas |
| Maqueta MDF 3,25 mm | 1 juego | Gabinete habitación + panel de la central, corte láser |

**La maqueta.** El diseño paramétrico propio (generador Python → DXF) se cortó en MDF de 3,25 mm sin compensación de kerf — los encastres de dedos cerraron a presión. La casita-habitación lleva el HW-201 en el dintel de la entrada custodiando el acceso, el MQ-9 empotrado en el techo como detector real (la celda asoma adentro, la placa atornillada afuera por sus agujeros de fábrica) y el extractor en el lateral con rejilla de arcos concéntricos con puentes (el perímetro nunca se corta completo — el disco no cae). El panel de la central lleva el LCD y la grilla acústica del buzzer.

## 1.4 Canal de gas MQ-9

El MQ-9 se alimenta a 5 V por su calentador interno y entrega en AO una tensión que puede llegar a ~5 V. Como el ADC del STM32 acepta como máximo 3,3 V, la señal pasa por un **divisor resistivo 10 kΩ/20 kΩ** (factor 0,667) antes de entrar a PA0.

| Medición | Valor |
|---|---|
| AO directo en aire limpio (banco) | **530 mV** |
| Punto medio del divisor en PA0 | **343 mV** (teórico 353 mV; diferencia <3 %) |
| Lectura ADC en banco / en maqueta | **409 / 464** cuentas (deriva del calentador) |

El firmware lee ADC1 canal 0 con **promedio de 16 muestras cada 100 ms**. La calibración del umbral con datos reales se describe en §3.2.

## 1.5 Barrera infrarroja HW-201

El módulo integra emisor y receptor IR con preset de sensibilidad. Alimentado a **3,3 V** (obligatorio por PA4 TTa) y con el preset ajustado hasta detección confiable a ~10 cm:

| Medición | Valor |
|---|---|
| OUT sin obstrucción | **3,26 V** (HIGH) |
| OUT con objeto frente al sensor | **76 mV** (LOW) |

La polaridad resultó **activo-baja**: el haz libre entrega HIGH y la detección, LOW — la lógica de entrada quedó `.intruso = !readButton_GPIO(barreraIR)`.

## 1.6 Etapa de potencia HL-52

El módulo de dos relés no trae el jumper JD-VCC que el diseño preveía para aislar la lógica de las bobinas. Con VCC = 5 V compartido, un GPIO push-pull de 3,3 V deja ~1,7 V residuales sobre el optoacoplador en reposo — riesgo de relé medio-activado. Solución: PF7/PF8 configurados **open-drain** (`GPIO_MODE_OUTPUT_OD`), de modo que en reposo el pin queda en alta impedancia y la entrada flota a 5 V (0 V sobre el opto, OFF limpio); activo, el pin hunde a masa.

Las cargas se conectan COM→+5V, NO→carga→GND. En el armado quedaron cruzadas (buzzer en IN1, motor en IN2) y se corrigió **por firmware** intercambiando los argumentos de `actuadoresInit` — posible porque los pines van por parámetro (§2.3).

---

# 2 / SOFTWARE

## 2.1 Código fuente del proyecto

Proyecto en STM32CubeIDE **Proyecto_Final_Grupo_3_2026**

GitHub: https://github.com/ivanplaate-oss/Grupo_3_TDII_2026/tree/main/AFP_6_7_8_TDII_2026/Proyecto_Final_Grupo_3_2026

## 2.2 Organización de los módulos

El firmware se organiza en **cuatro capas**: aplicación (`main.c`, la única que conoce el negocio), drivers propios en `Drivers/API`, HAL de ST y hardware. Los archivos de cabecera en `Drivers/API/Inc` exponen las funciones públicas; los `.c` de `Drivers/API/Src` contienen los detalles.

| Módulo | Responsabilidad y procedencia |
|---|---|
| `API_GPIO` | LEDs, botones y pines; `MX_GPIO_Init` vive dentro del driver. Reutilizado de AFP3. |
| `API_delay` | Retardos no bloqueantes sobre `HAL_GetTick`. Reutilizado de AFP4. |
| `API_debounce` | MEF antirrebote 40 ms; usa `API_delay` internamente. Reutilizado de AFP5. |
| `API_Actuadores` | Relés sirena/ventilador, nivel activo configurable. Desarrollo del grupo. |
| `API_GasMQ` | ADC del MQ-9: lectura cruda y promediada. Desarrollo del grupo. |
| `API_I2C_LCD` | LCD HD44780 4-bit vía PCF8574 por I²C1. Desarrollo del grupo. |
| `API_Bluetooth` | UART del módulo BT: transmisión y **recepción por interrupción**. Desarrollo del grupo. |
| `API_Alarma` | **MEF pura** del sistema: no toca hardware, recibe entradas y devuelve salidas por struct. |
| `main.c` | Cablea las entradas físicas → MEF → salidas; tonos de confirmación. |

## 2.3 Filosofía de programación empleada

El firmware sigue la metodología de **programación por drivers** adoptada por el grupo:

**Un driver = una función bien delimitada.** Cada driver es dueño de su periférico: `API_Bluetooth` posee UART5, `API_GasMQ` el canal ADC, `API_I2C_LCD` I2C1 y `API_GPIO` los GPIO — por eso `MX_GPIO_Init` se movió de `main.c` al driver. Cada recurso tiene un solo dueño.

**Portable: nada atado a la placa.** Dentro de los `.c` no hay nombres de pines ni periféricos literales; todo llega por parámetro al inicializar, y el estado interno vive en variables `static` del `.c` (encapsulado):

```c
debounceFSM_init();
gasMQInit(&hadc1, ADC_CHANNEL_0);     /* driver recibe handle + canal */
btInit(&huart5);                    /* driver recibe la UART a usar   */
actuadoresInit(releVent, releSirena);/* driver recibe sus pines        */
lcdOk = lcdInit(&hi2c1, LCD_ADDR_PCF8574);
alarmaInit();
```

**Los drivers evolucionan y se reutilizan.** `API_debounce` usa `API_delay` por dentro; la mini-MEF de los tonos de sirena también lo reusa — un driver es una capa sobre la anterior, no código duplicado.

**main.c limpio.** En el código de usuario no hay llamadas HAL ni pines literales: todo GPIO pasa por `API_GPIO`, todo timing por `API_delay`, todo periférico por su driver. La configuración son `#define` al tope (`GAS_UMBRAL`, `BEEP_*`, `BT_CMD_*`, `LCD_COLS`) y los pines usan los nombres generados por CubeMX — si el `.ioc` remapea un pin, el código lo sigue. El `while(1)` refleja el diagrama de flujo:

```c
while (1)
{
    /* 1. ENTRADAS: debounceFSM_update + btUpdate + ADC gas cada 100ms
           + parseo del comando BT -> flags para la MEF                */
    /* 2. MEF:      entradas{} -> alarmaUpdate() -> salidas{}
                    si hubo transicion de estado -> beepStart()         */
    /* 3. SALIDAS:  reles, notificacion BT, LEDs, LCD cada 500ms         */
}
```

## 2.4 Máquina de estados de la alarma

La MEF es **lógica pura**: `alarmaUpdate()` recibe un struct con las entradas ya elaboradas y devuelve otro con las salidas pedidas — no toca un GPIO, por lo que se puede testear sin placa (§6.2).

| Estado | Comportamiento |
|---|---|
| INICIANDO | Mensaje en LCD; transición automática a DESARMADO tras el precalentamiento |
| DESARMADO | LD1 fijo; el gas se monitorea siempre, la barrera no dispara |
| ARMADO | LD2 fijo + confirmación acústica (2 pitidos × 80 ms); la barrera ya dispara |
| ALARMA | LD3 parpadea, LCD `ALARMA!`, sirena + extractor activos, notificación BT |

Reglas implementadas:

- La barrera solo dispara en ARMADO; el **gas dispara siempre**, incluso desarmado.
- `SILENCE` **no es desarmar**: apaga la sirena, el extractor sigue y el sistema permanece en alarma.
- `DESARM` desde alarma produce la confirmación larga (400 ms); si la alarma fue por gas y el gas sigue presente, **se rechaza** (`NO DESARMA: GAS PRESENTE`) — hay que ventilar primero.
- Los tonos suenan por **transición de estado** de la MEF — igual por BT o por el botón USER.

## 2.5 Periféricos y configuración

| Recurso | Configuración utilizada |
|---|---|
| ADC1 | Canal 0 (PA0), 12 bits; promedio de 16 muestras cada 100 ms |
| UART5 | 9600 baud (módulo BLE); **RX por interrupción**, TX bloqueante acotada |
| I2C1 | 100 kHz, direccionamiento 7 bits; LCD en 0x27 |
| GPIO | PF7/PF8 open-drain (relés) · PA4 entrada (barrera) · PB0/PB7/PB14 LEDs · PC13 USER |
| USART3 | VCP del ST-LINK a 115200 baud (diagnóstico durante el desarrollo) |
| Temporización | SysTick 1 ms de la HAL; todos los retardos por `API_delay` |

## 2.6 Salidas locales y confirmación acústica

- **LCD 16×2**: línea 1 el estado (`DESARMADO`, `ARMADO`, `ALARMA!`), línea 2 `Gas:####`; refresco cada 500 ms.
- **LEDs onboard**: LD1 = desarmado, LD2 = armado, LD3 parpadea en alarma.
- **Tonos por el relé de sirena**: ARM = 2×80 ms, DESARM = 1×400 ms, generados por una mini-MEF no bloqueante (`beepStart`/`beepUpdate` con `API_delay`) — confirmación acústica sin PWM ni hardware adicional.
- **Notificaciones BT**: `SISTEMA ARMADO`, `ALARMA: INTRUSO`, `ALARMA: GAS DETECTADO`, `SISTEMA DESARMADO`, `NO DESARMA: GAS PRESENTE` y respuesta a `STATUS` con estado + nivel de gas.

---

# 3 / PRUEBAS Y RESULTADOS

## 3.1 Ensayo por interfaz

El armado se realizó **por etapas, una interfaz a la vez**, midiendo con el multímetro antes de conectar cada señal al MCU (regla: el pin del micro es lo último que se conecta). Como instrumento de diagnóstico se usaron dos bloques temporales del firmware que reportan por el VCP: `LCD_SCAN` (barrido de direcciones I²C + recuperación de bus) y `BT_RESCUE` (comandos AT a 38400 baud, resultó innecesario). Ambos se retiraron en la entrega.

| Interfaz | Ensayo | Resultado |
|---|---|---|
| ST-LINK | Descarga con `STM32_Programmer_CLI` | Firmware ~29 KB, verificado ✅ |
| Bluetooth | Comandos `ARM/DESARM/SILENCE/STATUS` + notificaciones de la MEF | Bidireccional, comandos en ráfaga ✅ |
| LCD I²C | Scanner + escritura | ACK en **0x27**, muestra estado + `Gas:####` ✅ |
| MQ-9 | Cadena AO → divisor → ADC | 530 mV → 343 mV → ~464 cuentas ✅ |
| Barrera | Detección a 10 cm | 3,26 V libre / 76 mV detección, dispara en ARMADO ✅ |
| Relés | Ambos canales con cargas reales | Sirena y extractor en secuencia MEF ✅ |

## 3.2 Calibración del umbral de gas

Con el sistema montado en la maqueta, estímulo = algodón con alcohol en el piso (~12 cm del sensor):

| Medición | Valor |
|---|---|
| Aire limpio | **464** cuentas |
| Pico con alcohol | **2679** cuentas |
| **`GAS_UMBRAL` adoptado** | **1200** |

Criterio: ~2,6× sobre el baseline para absorber la deriva del MQ-9 (temperatura, humedad, warm-up) sin falsos disparos, y ~45 % del pico medido para que siga disparando con estímulos más débiles o más lejanos.

Secuencias funcionales completas verificadas: ARM → barrera → SILENCE → DESARM con tonos; gas → SILENCE → `DESARM` **rechazado** con gas presente; comandos BT en ráfaga tras la migración del RX a interrupción (§4.1).

---

# 4 / PRUEBAS Y RESULTADOS

## 4.1 Diagnóstico y soluciones de integración

Durante la integración se encontraron **nueve discrepancias relevantes**, todas diagnosticadas y resueltas:

| Síntoma | Causa identificada | Intervención y resultado |
|---|---|---|
| El "HC-05" no crea puerto COM en Windows ni aparece en iOS | Es un **clon BLE** (familia JDY-31/HM-10): GATT FFE0/FFE1, sin perfil SPP | Cliente correcto: app de terminal BLE. El firmware no cambia — es puente transparente UART↔BLE ✅ |
| I²C sin respuesta, 0 dispositivos | Backpack alimentado por fuente externa **sin GND común** con la placa | Unión de tierras (regla del diseño) → bus operativo |
| I²C seguía muerto, bus "ocupado" | SCL cableado en **CN7-13 en vez de CN10-13** (conectores distintos); el multímetro medía 5 V por el pull-up del backpack | Reubicado a CN10-13 → ACK en 0x27 |
| Flag BUSY trabado al arrancar | Falso START en el bus | Recuperación: 9 pulsos SCL como GPIO + STOP + reset del periférico |
| Barrera sin detección a 3,3 V | Preset de fábrica fuera de rango a esa tensión; además resultó **activo-baja** | Calibración del preset + inversión de `.intruso` → dispara a 10 cm |
| Riesgo de relés medio-activados | El HL-52 **no tiene JD-VCC**: con GPIO 3,3 V quedan ~1,7 V residuales en el opto | PF7/PF8 en **open-drain** → OFF limpio |
| Buzzer con 4,6 V no sonaba | Elemento **polarizado** (no era piezo pasivo como se sospechó) | Inversión de cables → sirena sonora |
| `SILENCE` apagaba el motor en vez de la sirena | Cargas cableadas en los relés opuestos | Intercambio de pines en `actuadoresInit`, cero recableado |
| Comandos BT perdidos, latencia ~30 s | (a) parser exigía `\n` que la app no envía; (b) **RX por polling** de 1 byte/iteración perdía bytes por overrun con el lazo ocupado | Despacho por silencio de línea 150 ms + **RX por interrupción** (UART5 IRQ + `HAL_UART_RxCpltCallback`, re-armado en `HAL_UART_ErrorCallback`) → ráfaga de comandos atendida |

La última discrepancia es la más representativa: la UART recibe 1 byte cada ~1 ms (9600 baud) y el lazo tiene tramos de 10–25 ms (notificaciones BT, LCD, ADC). Con polling los bytes se pisaban en el registro de recepción y los comandos llegaban rotos. Al migrar el RX a interrupción, la ISR acumula bytes sin depender del ritmo del lazo — un caso real de la tensión entre polling cooperativo y eventos asíncronos.

Además se corrigió un defecto del propio diagnóstico (`HAL_UART_Receive` de tamaño fijo descartaba respuestas cortas → `HAL_UARTEx_ReceiveToIdle`) y se observó una caída puntual del vínculo BLE al desexcitar relés (pico en el rail de 5 V compartido) — mitigación sugerida en §5.

---

# 5 / CONCLUSIONES

## Alcance del prototipo y trabajo futuro

El sistema quedó **integrado y verificado de punta a punta** en la maqueta: comunicación BLE bidireccional con comandos en ráfaga, display I²C en 0x27, cadena analógica del MQ-9 calibrada con datos reales, barrera IR activo-baja a 3,3 V y etapa de potencia accionando las cargas reales en la secuencia completa ARM → ALARMA → SILENCE → DESARM, incluida la regla de seguridad que rechaza el desarmado con gas presente.

### Comparación con el alcance mínimo del enunciado

| Requisito del enunciado | Implementación | Evaluación |
|---|---|---|
| Comunicación inalámbrica | Bluetooth LE por UART5 con app de terminal (comandos + notificaciones + STATUS) | Cumplido ✅ |
| Display | LCD 16×2 por I²C1 (estado + nivel de gas) | Cumplido ✅ |
| Señal analógica | MQ-9 por ADC1 con divisor de tensión y promedio | Cumplido, calibrado con datos reales ✅ |
| Señales digitales | Barrera HW-201 (GPIO), I²C (LCD), UART (BLE) | Cumplido ✅ |
| Módulo de potencia | HL-52 de 2 relés accionando cargas reales | Cumplido ✅ |
| Cargas eléctricas de potencia | Buzzer (sirena) + motor DC (extractor) | Cumplido ✅ |

### Funcionalidades agregadas sobre el diseño original

- **Tonos de confirmación** acústica por transición de estado usando el relé de sirena — sin hardware adicional.
- **Regla de seguridad** `NO DESARMA: GAS PRESENTE` — la alarma por gas no se apaga mientras el riesgo persiste.
- **RX por interrupción** con despacho por silencio de línea — robustez de comandos bajo carga del lazo.

### Prioridades de la siguiente etapa

1. **Antipérdida del vínculo BLE** ante picos de los relés: capacitor 100–470 µF + 100 nF en la alimentación del módulo, o alimentarlo desde el regulador de la placa.
2. **Protección de PA0 flotante**: si el sensor se desconecta, la lectura queda ~1321 — cerca del umbral; conviene detectar desconexión (pull-down o validación de rango).
3. **Histéresis del umbral de gas** para evitar oscilaciones de la alarma cerca de 1200 cuentas.
4. **Registro de eventos** (timestamp de alarmas) aprovechando el VCP libre de USART3.

---

# 6 / ANEXO TÉCNICO

## 6.1 Código de referencia

Las rutas parten de `AFP_6_7_8_TDII_2026/Proyecto_Final_Grupo_3_2026`. Los números de línea corresponden a la versión entregada en el repositorio.

| Ruta | Líneas | Función o decisión |
|---|---|---|
| `Core/Src/main.c` | 265–330 | Lazo principal: entradas → MEF → salidas |
| `Core/Src/main.c` | 286–296 | Inyección de entradas a la MEF pura |
| `Core/Src/main.c` | 302–308 | Disparo de tonos por transición de estado |
| `Core/Src/main.c` | 164–210 | Mini-MEF de pitidos (`beepStart`/`beepUpdate`) |
| `Drivers/API/Src/API_Bluetooth.c` | 59–77 | ISR: `RxCpltCallback` + re-armado en `ErrorCallback` |
| `Drivers/API/Src/API_Bluetooth.c` | 118–140 | `btUpdate`: despacho por silencio de línea 150 ms |
| `Drivers/API/Src/API_Alarma.c` | 71–148 | `alarmaUpdate`: MEF pura + regla `NO DESARMA` (línea 120) |
| `Drivers/API/Src/API_delay.c` | completo | Retardo no bloqueante reutilizado en todo el sistema |
| `Drivers/API/Src/API_debounce.c` | completo | Antirrebote 40 ms (driver sobre driver) |

## 6.2 Fragmentos del firmware

**MEF pura con structs de inyección** — `API_Alarma` recibe las entradas ya elaboradas y devuelve las salidas pedidas; no toca hardware y es testeable sin placa:

```c
const alarmaInputs_t entradas = {
    .boton        = readKey(),
    .cmdArm       = cmdArm,
    .cmdDesarm    = cmdDesarm,
    .cmdSilence   = cmdSilence,
    .gasDetectado = (gasNivel > GAS_UMBRAL),
    .intruso      = !readButton_GPIO(barreraIR)   /* activo-bajo */
};
alarmaOutputs_t salidas;
alarmaUpdate(&entradas, &salidas);       /* logica pura, sin hardware */
```

**Recepción serie por interrupción** — la ISR acumula bytes sin depender del lazo; un overrun rearma el canal:

```c
void HAL_UART_RxCpltCallback(UART_HandleTypeDef * huart) {
    if (huart == btUart) {
        btProcesarByte(rxByteIt);                 /* byte -> rxBuffer */
        HAL_UART_Receive_IT(btUart, &rxByteIt, 1);/* rearmar          */
    }
}
void HAL_UART_ErrorCallback(UART_HandleTypeDef * huart) {
    if (huart == btUart)
        HAL_UART_Receive_IT(btUart, &rxByteIt, 1);/* overrun: rearma  */
}
```

**Retardo no bloqueante** — `delayInit` carga sin arrancar; `delayRead` arma en el primer llamado, devuelve `true` una vez al cumplirse y se rearma. ~6 retardos simultáneos sobre un solo SysTick, sin un solo `HAL_Delay`:

```c
delayInit(&gasDelay, GAS_MUESTREO_MS);     /* carga duracion, NO arranca */
if (delayRead(&gasDelay))                  /* arma al 1er llamado, evalua */
    gasNivel = gasMQReadAvg(GAS_MUESTRAS); /* y rearma solo al cumplirse  */
```

## 6.3 Video de funcionamiento y presentación

- **Video del prototipo funcionando** (secuencia ARM → alarma → SILENCE → DESARM sobre la maqueta):
  https://github.com/ivanplaate-oss/Grupo_3_TDII_2026/blob/main/Proyecto_Grupo_3_TDII.mp4
- **Presentación del proyecto**:
  https://github.com/ivanplaate-oss/Grupo_3_TDII_2026/blob/main/Exposicion_Alarma_Ambiental_Grupo_3.pdf
- **Repositorio completo** (firmware + informes AFP):
  https://github.com/ivanplaate-oss/Grupo_3_TDII_2026

---

# 7 / REFERENCIAS

## Documentación técnica y bibliografía

**Placa, sensores y componentes**

- [1] STMicroelectronics. *UM1974 — STM32 Nucleo-144 boards (MB1137)*. Tabla 17: asignación de pines y conectores de la NUCLEO-F429ZI.
- [2] STMicroelectronics. *STM32F429xx — Datasheet*. Estructura de I/O (pines FT/TTa) y periféricos.
- [3] Hanwei Electronics. *MQ-9 Semiconductor Sensor for CO/Combustible Gas — Datasheet*. Curva de sensibilidad y calentador.
- [4] Texas Instruments. *PCF8574 — Remote 8-Bit I/O Expander for I²C Bus*. Expansor de la interfaz de pantalla.
- [5] Hitachi / Sitronix. *HD44780U — LCD Controller*. Control de la pantalla alfanumérica 16×2.
- [6] Elecrow / documentación de módulo. *HL-52 v1.0 — 2-Channel Relay Module*. Optoacopladores y entrada activo-baja.
- [7] *HW-201 — Módulo barrera infrarroja por reflexión*. Características del preset y salida digital.

**Software y bibliotecas**

- [8] STMicroelectronics. *UM1725 — STM32CubeF4 HAL/LL Driver Description*. `HAL_UART_Receive_IT`, callbacks, `HAL_I2C_*`, `HAL_ADC_*`.
- [9] STMicroelectronics. *STM32CubeIDE / STM32CubeMX — User guides*. Generación de inicialización de periféricos.
- [10] NXP. *UM10204 — I²C-bus specification and user manual*. §3.1.16: recuperación de bus por pulsos de reloj.
- [11] Apuntes de cátedra TDII: programación por drivers API, MEF y retardos no bloqueantes.
