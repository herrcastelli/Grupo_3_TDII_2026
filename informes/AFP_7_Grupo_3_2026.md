# Diseño del Software — AFP N°7 (PYD)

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

---

## 1. Introducción

Este documento presenta el **diseño de la arquitectura de software** del Proyecto Final del grupo: un **sistema de alarma ambiental con acceso Bluetooth** sobre plataforma NUCLEO-STM32F429ZI, cuya propuesta de hardware y selección de componentes fue desarrollada en la AFP N°6.

El diseño se realizó siguiendo las pautas de la cátedra: estructura modular por drivers en capa `Drivers/API`, funciones con roles bien delimitados, lógica de control mediante máquina de estados y planificación de la interacción entre hardware y software. El documento incluye la arquitectura en capas, el esquema de funciones de cada driver (nombre y parámetros de entrada/salida), el diagrama de estados del sistema, el diagrama de flujo del programa principal y el plan de conexionado listo para la implementación en STM32CubeIDE.

## 2. Arquitectura modular del software

El firmware se organiza en **cuatro capas**, de más abstracta a más cercana al hardware. Cada capa solo conoce la interfaz pública de la capa inferior — nunca los detalles internos — lo que permite portar los drivers a otra plataforma cambiando únicamente la capa de aplicación.

![Arquitectura en capas](diagrama_capas.svg)

| Capa | Contenido | Responsabilidad |
|---|---|---|
| **Aplicación** (`Core/Src/main.c`) | `main()` + funciones privadas de la app | Es la única capa que conoce la lógica de negocio: cablea los pines, lee las entradas físicas, las elabora en eventos para la MEF y refleja las salidas en el hardware. |
| **Drivers API** (`Drivers/API/`) | `API_Alarma`, `API_Actuadores`, `API_GasMQ`, `API_I2C_LCD`, `API_Bluetooth` + los de las prácticas anteriores (`API_GPIO`, `API_delay`, `API_debounce`) | Módulos portables, un driver = una función/periférico bien delimitada. Ninguno contiene pines ni periféricos hardcodeados: reciben handles y pines por parámetro al inicializar. |
| **HAL STM32** (`stm32f4xx_hal_*`) | `HAL_ADC`, `HAL_I2C`, `HAL_UART`, `HAL_GPIO`, `HAL_GetTick` | Abstracción de los periféricos del microcontrolador provista por ST. |
| **CMSIS + Hardware** | STM32F429ZITx + módulos externos | Registros del MCU y dispositivos físicos (MQ-9, barrera IR HW-201, PCF8574/LCD, módulo BLE, relés). |

## 3. Esquema de funciones por driver

Todas las funciones siguen la convención de la cátedra: tipos portables (`bool_t`/`tick_t`), retorno `bool_t` donde puede fallar la operación, y nada de literales de pines dentro de la lógica.

### 3.1 `API_Alarma` — MEF del sistema (lógica pura, portable)

El driver **no toca hardware**: recibe las entradas ya elaboradas en una estructura y devuelve las salidas que la aplicación debe reflejar. Esto lo hace 100 % portable y testeable.

```c
/* Estados */
typedef enum { ALARMA_INICIALIZAR, ALARMA_DESARMADO,
               ALARMA_ARMADO, ALARMA_ALARMA } alarmaState_t;

/* Entradas elaboradas por la aplicacion */
typedef struct {
    bool_t boton;          /* pulsacion validada (USER Btn) */
    bool_t cmdArm;         /* comando ARM por Bluetooth    */
    bool_t cmdDesarm;      /* comando DESARM por Bluetooth */
    bool_t cmdSilence;     /* comando SILENCE por Bluetooth*/
    bool_t gasDetectado;   /* nivel de gas sobre umbral    */
    bool_t intruso;        /* barrera IR cortada           */
} alarmaInputs_t;

/* Salidas que la aplicacion refleja en el hardware */
typedef struct {
    bool_t sirena;         /* true = sirena encendida      */
    bool_t ventilador;     /* true = extractor encendido   */
    bool_t notificar;      /* true = hay evento a notificar*/
    char   mensaje[40];    /* texto del evento/estado      */
} alarmaOutputs_t;
```

| Función | Entrada | Salida | Rol |
|---|---|---|---|
| `alarmaInit` | — | — | Inicializa la MEF en `ALARMA_INICIALIZAR` y el timer de precalentamiento del MQ. |
| `alarmaUpdate` | `const alarmaInputs_t *entradas` | `alarmaOutputs_t *salidas` | Ejecuta un paso de la MEF: evalúa transiciones y escribe las salidas. Se llama periódicamente desde el lazo principal. |
| `alarmaEstado` | — | `alarmaState_t` | Devuelve el estado actual (para el display y comandos STATUS). |

### 3.2 `API_Actuadores` — relés sirena y extractor (módulo HL-52)

| Función | Entrada | Salida | Rol |
|---|---|---|---|
| `actuadoresInit` | `gpioPin_t sirena, gpioPin_t ventilador` | — | Configura ambos pines como salida y deja los relés apagados. El nivel activo se ajusta con `ACTUADOR_NIVEL_ACTIVO` (activo-bajo típico del módulo). |
| `sirenaOn` / `sirenaOff` | — | — | Enciende/apaga el relé de sirena. |
| `ventiladorOn` / `ventiladorOff` | — | — | Enciende/apaga el relé del extractor. |

### 3.3 `API_GasMQ` — sensor MQ-9 por ADC

| Función | Entrada | Salida | Rol |
|---|---|---|---|
| `gasMQInit` | `ADC_HandleTypeDef *hadc, uint32_t canal` | — | Asocia el driver al ADC y canal configurados por CubeMX. |
| `gasMQReadRaw` | — | `uint16_t` (0..4095) | Una conversión ADC de 12 bits. |
| `gasMQReadAvg` | `uint8_t muestras` | `uint16_t` | Promedio de N lecturas — filtra el ruido del sensor. |
| `gasMQAlerta` | `uint16_t umbral` | `bool_t` | `true` si el promedio supera el umbral de alarma. |

### 3.4 `API_I2C_LCD` — LCD 16x2 vía PCF8574

Implementa el protocolo HD44780 en modo 4 bits sobre el expansor I2C.

| Función | Entrada | Salida | Rol |
|---|---|---|---|
| `lcdInit` | `I2C_HandleTypeDef *hi2c, uint8_t direccion` | `bool_t` | Secuencia de inicialización HD44780; `false` si el PCF8574 no responde en el bus. |
| `lcdClear` | — | — | Borra la pantalla. |
| `lcdSetCursor` | `uint8_t columna, uint8_t fila` | — | Posiciona el cursor (0..15, 0..1). |
| `lcdPrint` | `const char *texto` | — | Escribe una cadena desde el cursor. |
| `lcdBacklight` | `bool_t encendida` | — | Controla la retroiluminación. |

### 3.5 `API_Bluetooth` — módulo BLE serie por UART5

El módulo de radio (vendido como "HC-05" pero en realidad un **clon BLE** de la familia JDY-31/HM-10, servicio GATT `FFE0` + característica `FFE1`) actúa como **puente transparente UART↔Bluetooth LE**: los bytes escritos en UART5 salen por BLE y viceversa, a 9600 baud. El cliente es cualquier app de terminal BLE (p. ej. LightBlue) — no se usan puertos COM clásicos ni comandos AT tipo HC-05.

Recepción **no bloqueante**: `btUpdate()` acumula bytes hasta `\r`/`\n` y el comando queda disponible como línea completa.

| Función | Entrada | Salida | Rol |
|---|---|---|---|
| `btInit` | `UART_HandleTypeDef *huart` | — | Asocia el driver a la UART y arranca la recepción. |
| `btSend` | `const char *texto` | `bool_t` | Envía una cadena por la UART. |
| `btUpdate` | — | — | Procesa la recepción; se llama en cada vuelta del lazo. |
| `btReadCommand` | `char *comando, uint8_t maxLen` | `bool_t` | Devuelve `true` y copia el comando si hay uno completo pendiente (one-shot: consume el buffer). |

### 3.6 Drivers de prácticas anteriores (reutilizados)

| Driver | Funciones usadas | Rol en el proyecto |
|---|---|---|
| `API_GPIO` | `readButton_GPIO`, `writeLedOn/Off_GPIO`, `MX_GPIO_Init` | Lectura del pulsador USER y señalización con LEDs onboard. |
| `API_delay` | `delayInit`, `delayRead` | Temporizaciones no bloqueantes (precalentamiento MQ, refresco de LCD, lectura periódica del ADC). |
| `API_debounce` | `debounceFSM_init`, `debounceFSM_update`, `readKey` | Validación del pulsador USER por MEF antirrebote de 40 ms. |

## 4. Diagrama de estados del sistema

El comportamiento general es una **MEF de 4 estados**. Las transiciones son disparadas por eventos que la aplicación elabora (pulsación validada, comandos BT, gas sobre umbral, intrusión).

![MEF de la alarma](diagrama_mef.svg)

**Reglas de operación implementadas:**

- `INICIALIZAR` → `DESARMADO` automático tras 15 s de precalentamiento del MQ-9 (el sensor necesita estabilizar su calentador).
- **El gas dispara la alarma en cualquier estado** (protección de seguridad permanente); la **barrera IR solo dispara con el sistema armado**.
- `DESARMADO` ⇄ `ARMADO` por pulsación del botón USER o comandos `ARM`/`DESARM`.
- En `ALARMA`: el **extractor queda siempre encendido**; la sirena se apaga solo con `SILENCE` (la alarma continúa).
- **No se puede desarmar con gas presente**: si `gasDetectado` sigue activo, `DESARM` no tiene efecto hasta que el nivel baje.
- Cada transición genera `salidas.notificar = true` con un `mensaje` que la app envía por BT y muestra en el LCD.

## 5. Diagrama de flujo del programa principal

El lazo principal es **completamente no bloqueante**: cada etapa hace su trabajo y cede el control, coordinada por temporizadores `API_delay`.

![Flujo del main](diagrama_flujo_main.svg)

**Secuencia del lazo `while(1)`:**

1. `debounceFSM_update(lectura del USER Btn)` — alimenta la MEF antirrebote.
2. `btUpdate()` + parseo del comando recibido → setea los flags `cmdArm/cmdDesarm/cmdSilence` de `alarmaInputs_t`.
3. Cada 100 ms: `gasMQReadAvg(16)` → flag `gasDetectado`; lectura de la barrera IR → flag `intruso`.
4. `alarmaUpdate(&entradas, &salidas)` — un paso de la MEF.
5. Aplicar `salidas.sirena`/`salidas.ventilador` sobre los relés y los LEDs de estado (LD1 armado, LD2 desarmado, LD3 alarma).
6. Si `salidas.notificar`: enviar `salidas.mensaje` por `btSend()` y refrescar el LCD con estado + nivel de gas.

## 6. Plan de interacción hardware–software (conexionado)

### 6.1 Asignación pin ↔ función ↔ driver ↔ borne físico

Los bornes físicos corresponden a los conectores **ST Zio (CN7-CN10)** de la NUCLEO-F429ZI (UM1974, Tabla 17). **Todas las señales del diseño caen en conectores hembra poblados de fábrica — no se requiere soldadura en la placa.** Los conectores ST morpho (CN11/CN12) vienen como footprints sin soldar y **no se utilizan** en este diseño.

| Pin MCU | Periférico | Función | Driver | Borne físico | Nombre Zio |
|---|---|---|---|---|---|
| PA0 | ADC1_IN0 | Salida AO del MQ-9 (vía divisor resistivo) | `API_GasMQ` | **CN10 pin 29** | D32 |
| PA4 | GPIO in | Salida OUT del sensor HW-201 (barrera IR) | `main.c` (GPIO directo) | **CN7 pin 17** | D24 |
| PB9 | I2C1 SDA | Bus I2C del adaptador PCF8574 (LCD) | `API_I2C_LCD` | **CN7 pin 4** | D14 (SDA) |
| PB6 | I2C1 SCL | Bus I2C del adaptador PCF8574 (LCD) | `API_I2C_LCD` | **CN10 pin 13** | D26 |
| PC12 | UART5 TX | Comunicación con el módulo BLE | `API_Bluetooth` | **CN8 pin 10** | D47 |
| PD2 | UART5 RX | Comunicación con el módulo BLE | `API_Bluetooth` | **CN8 pin 12** | D48 |
| PF7 | GPIO out | Entrada IN1 del módulo de relés | `API_Actuadores` | **CN9 pin 26** | D62 |
| PF8 | GPIO out | Entrada IN2 del módulo de relés | `API_Actuadores` | **CN9 pin 24** | D61 |
| PC13 | GPIO in (EXTI) | Pulsador USER (armar/desarmar local) | `API_debounce` + `API_GPIO` | — (onboard) | — |
| PB0/PB7/PB14 | GPIO out | LEDs onboard LD1/LD2/LD3 | `API_GPIO` | — (onboard) | — |
| PD8/PD9 | USART3 | Consola de depuración por VCP del ST-LINK | HAL UART (debug) | — (interno ST-LINK) | — |
| — | — | +5V (auxiliar) / +3V3 (VCC barrera IR) / GND | — | **CN8 pins 9 / 7 / 11-13** | — |

### 6.2 Verificación de niveles de tensión (datasheets)

Compatibilidad eléctrica verificada entre cada módulo y el MCU (estructura de E/S del STM32F429ZITx según DS9405, Tabla 10):

| Módulo | Comunicación | Nivel de lógica | VCC | Pin MCU (estructura) | Protección requerida |
|---|---|---|---|---|---|
| MQ-9 (placa MH) | AO analógico **0–5 V** · DO 0/5 V TTL | 5 V | 5 V | PA0 (FT) | **Divisor resistivo** AO→PA0 (ADC mide máx. 3.3 V) |
| Barrera IR HW-201 (emisor+receptor integrados, reflexión) | Digital OUT | = VCC del módulo | 3.3–5 V | **PA4 (TTa — NO tolera 5 V)** | **Alimentar a 3.3 V** (salida queda en dominio 3.3 V) o divisor |
| LCD + PCF8574 | I²C open-drain (VIH = 0.7·VDD = 3.5 V) | Pull-ups del backpack a 5 V | 5 V | PB6, PB9 (FT) | **Ninguna** — pines FT toleran 5 V; el STM32 solo tira a masa |
| Módulo BLE (clon "HC-05", puente UART↔BLE GATT `FFE0`/`FFE1`) | UART ↔ BLE | **3.3 V** | 3.6–6 V (→5 V) | PC12, PD2 (FT) | **Ninguna** — conexión directa TX↔RX |
| HL-52 (2 relés) | GPIO, entradas **activo-bajas** | VCC del lado optoacoplador | 5 V | PF7, PF8 (FT) | Ninguna para lógica (umbral de liberación ≈2.2 V < 3.3 V). Opción aislada: quitar jumper JD-VCC → VCC(opto)=3.3 V, JD-VCC(bobinas)=5 V |

**Regla derivada**: del lado de los módulos todo trabaja a 5 V; del lado del MCU todo es 3.3 V. Los únicos dos puntos que exigen adaptación son **AO del MQ-9** (divisor) y **OUT de la barrera IR** (alimentar el sensor a 3.3 V). El resto de las interfaces son directamente compatibles.

![Conexionado del sistema](diagrama_conexionado.svg)

**Puntos eléctricos definidos para el montaje (AFP8):**

- **Alimentación**: NUCLEO por USB (ST-LINK); módulos y cargas por la fuente ATX — **GND de ambas fuentes unidos** en la barra común.
- **Divisor resistivo** obligatorio entre AO del MQ-9 y PA0 (AO puede llegar a ~5 V y el ADC admite máx. 3.3 V — divisor ×0.66 con 10k/20k).
- **Lógica del relé**: HL-52 con entrada activo-baja típica — si invierte, cambiar `ACTUADOR_NIVEL_ACTIVO` a `GPIO_PIN_SET` en `API_Actuadores.h`.
- **Dirección I2C del LCD**: 0x27 por defecto; verificar 0x3F si el `lcdInit` devuelve `false`.
- **Polaridad de la barrera IR (HW-201, reflexión ~2–40 cm regulable por preset)**: su `OUT` suele ser **BAJO al detectar obstáculo** — verificar en montaje; si invierte, negar la lectura en `main.c` (línea comentada en el código).
- **Umbral de gas**: `GAS_UMBRAL = 1400` provisional — a calibrar en el primer encendido con el divisor real.

## 7. Estado de la implementación

El diseño de este documento ya está **implementado y compilando** en el proyecto `Proyecto_Final_Grupo_3_2026` (STM32CubeIDE): los cinco drivers nuevos (`API_Alarma`, `API_Actuadores`, `API_GasMQ`, `API_I2C_LCD`, `API_Bluetooth`) y el `main.c` que los integra compilan sin warnings (≈30 KB). Resta la etapa de **montaje del hardware, calibración de los parámetros anotados y verificación en placa**, correspondiente a la AFP N°8 (implementación en laboratorio).

## 8. Conclusiones

- El diseño modular en lenguaje C permite **escalabilidad, reutilización y fácil mantenimiento**: los drivers de las prácticas anteriores (GPIO, delay, debounce) se integraron sin modificar, y los nuevos siguen la misma convención.
- La definición clara de funciones y roles por módulo asegura **coherencia entre el hardware diseñado (AFP6) y el software** que lo controla: cada periférico tiene un único driver responsable.
- La MEF desacoplada del hardware (`alarmaInputs_t`/`alarmaOutputs_t`) permite **verificar el comportamiento del sistema antes de montarlo** y portar la lógica a otra plataforma sin tocar una línea.
- Los diagramas de flujo y de estados brindan una **visión verificable del comportamiento** antes de la implementación, reduciendo errores en la etapa de laboratorio.
