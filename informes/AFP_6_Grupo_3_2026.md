# Propuesta de Proyecto Final — Técnicas Digitales II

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

## Título del Proyecto Integrador

**Sistema de alarma ambiental con acceso Bluetooth**

**Plataforma embebida:** NUCLEO-STM32F429ZI

## Aplicación

El sistema protege un ambiente contra dos riesgos simultáneos: **intrusión**, detectada por una barrera infrarroja de perímetro, y **presencia de monóxido de carbono (CO) / gases combustibles**, medida por un sensor MQ-9 con salida analógica conectada al ADC del microcontrolador.

Ante un evento, el sistema activa dos cargas: un **buzzer** (alerta sonora) y un **ventilador/motor DC de extracción** (evacuación de aire contaminado), ambas conmutadas por un módulo de relés optoacoplado. Simultáneamente notifica por **Bluetooth** al dispositivo móvil del usuario y presenta el estado del sistema en un **display LCD 16x2**.

El armado y desarmado del sistema se realiza localmente con el pulsador USER de la placa (validado por el driver de antirrebote) o remotamente por comandos Bluetooth. La alarma por gas es permanente (no depende del armado) por tratarse de una protección de seguridad; la barrera infrarroja solo genera alarma con el sistema armado. Los tres LEDs onboard señalizan el estado: LD1 sistema armado, LD2 desarmado y LD3 alarma activa.

## Periféricos utilizados

**ADC1, I2C1, UART5, USART3, GPIO**

## Requisitos del enunciado y su cobertura

| Requisito mínimo | Solución adoptada |
|---|---|
| Comunicación inalámbrica Bluetooth | Módulo HC-05 por UART5 |
| Display | LCD 16x2 con adaptador PCF8574 por I2C1 |
| Señal analógica | Salida AO del sensor MQ-x en ADC1_IN0 |
| Señales digitales / entradas | Barrera IR (GPIO), pulsador USER (GPIO), UART5, I2C1 |
| Módulo de potencia | Módulo de relé de 2 canales optoacoplado |
| Actuador (carga eléctrica de potencia) | Buzzer + ventilador/motor DC de extracción |

## Diagrama de bloques del hardware

![Diagrama de bloques del sistema](diagrama_bloques.svg)

## Selección y justificación de componentes

| Módulo | Componente | Justificación técnica |
|---|---|---|
| Plataforma | STM32 NUCLEO-F429ZI (STM32F429ZITx, Cortex-M4F) | Placa de la materia. Cortex-M4F con 2 MB Flash, 256 KB RAM, ADC de 12 bits, múltiples UART e I2C. Integra ST-LINK para programación/depuración y VCP por USART3. |
| Sensor de gas | **Módulo MQ-9 (placa MH, comparador LM393)** | Detecta monóxido de carbono (CO) y gases combustibles (metano, GLP). Salida analógica AO proporcional a la concentración, leída por ADC1 — cumple el requisito de señal analógica. La salida digital DO (umbral ajustable por preset) queda como opción de disparo rápido. Componente ya disponible en el grupo (verificado físicamente). |
| Barrera de perímetro | **Par emisor + receptor infrarrojo** | Detector de cruce por corte de haz: al interrumpirse el haz, la salida del receptor cambia de estado — entrada digital para detección de intrusión. Componente ya disponible en el grupo. |
| Display | **LCD 16x2 con adaptador PCF8574 (I2C, dir. 0x27)** | Visualización local del estado (armado/desarmado/alarma, nivel de gas) con solo 2 hilos. Retroiluminado, económico y de amplia disponibilidad. |
| Comunicación | **Bluetooth HC-05 (placa ZS-040, chip CSR BC417)** | UART-Bluetooth clásico (SPP): telemetría hacia la app móvil y comandos remotos (armar, desarmar, consultar estado, silenciar alarma). Lógica 3.3 V compatible directo con el STM32; alimentación 3.6–6 V (se usa a 5 V). El pin EN permite configuración por comandos AT. Componente ya disponible en el grupo (verificado físicamente). |
| Potencia | **Módulo de relé de 2 canales (5 V, optoacoplado)** | Conmuta el buzzer y el ventilador aislando eléctricamente la lógica del microcontrolador. Cada canal tolera 10 A/250 VCA y se acciona con un GPIO. |
| Actuadores | **Buzzer (alerta sonora) + motor DC como extractor** | Cargas eléctricas accionadas por relé: el buzzer emite la alerta audible del evento y el motor DC evacúa el ambiente contaminado. El motor DC ya forma parte del inventario del grupo. |
| Fuente | **Fuente ATX de PC** | Provee 5 V y 12 V con GND común y corriente de sobra para la placa, los módulos y las cargas de potencia. Componente ya disponible en el grupo. |
| Entrada manual | Pulsador USER (PC13) + LEDs onboard (PB0/PB7/PB14) | Integrados en la placa: el pulsador arma/desarma el sistema (validado con `API_debounce`) y los LEDs señalizan el estado. |
| Consola debug | USART3 (PD8/PD9) → VCP del ST-LINK | Trazas de depuración por terminal serie sin hardware adicional. |

## Esquema preliminar de interconexión

### Asignación de pines del STM32F429ZITx

| Pin | Señal | Destino | Observaciones |
|---|---|---|---|
| PA0 | ADC1_IN0 | Salida AO del sensor MQ-9 (vía divisor resistivo) | Lectura de 0 a 4095 (12 bits) |
| PA4 | GPIO_Input | Salida del receptor IR (barrera) | Etiqueta `BARRERA_IR` |
| PB6 | I2C1_SCL | LCD (PCF8574) | Open-drain con pull-ups del bus |
| PB9 | I2C1_SDA | LCD (PCF8574) | Dirección 0x27 |
| PC12 | UART5_TX | RX del HC-05 | 9600 baudios por defecto |
| PD2 | UART5_RX | TX del HC-05 | Lógica 3.3 V |
| PD8 | USART3_TX | VCP ST-LINK | Consola de depuración, 115200 8N1 |
| PD9 | USART3_RX | VCP ST-LINK | |
| PF7 | GPIO_Output | IN1 del módulo relé (buzzer) | Etiqueta `RELE_SIRENA` |
| PF8 | GPIO_Output | IN2 del módulo relé (extracción) | Etiqueta `RELE_VENT` |
| PC13 | GPIO_Input | Pulsador USER (armar/desarmar) | Antirrebote por software |
| PB0 | GPIO_Output | LD1 verde | Estado: sistema armado |
| PB7 | GPIO_Output | LD2 azul | Estado: sistema desarmado |
| PB14 | GPIO_Output | LD3 rojo | Estado: alarma activa |

### Conexiones de alimentación

- **Fuente general**: fuente ATX de PC, que provee 5 V y 12 V con GND común para todo el sistema.
- **NUCLEO-F429ZI**: alimentada por el rail de 5 V de la fuente ATX o por USB del ST-LINK durante la depuración.
- **HC-05**: VCC a 5 V (el módulo regula internamente a 3.3 V), GND común.
- **LCD/PCF8574**: VCC a 5 V, GND común, SDA→PB9, SCL→PB6.
- **Sensor MQ-9**: VCC a 5 V (su circuito de calentamiento lo requiere), GND común. La salida AO del módulo puede alcanzar hasta ~5 V, por lo que **se intercala un divisor resistivo** (por ejemplo 10 kΩ/20 kΩ, relación 2/3) entre AO y PA0 para garantizar que el ADC reciba como máximo 3.3 V. La salida DO puede usarse como entrada digital alternativa con umbral ajustable por el preset del módulo.
- **Barrera IR**: emisor alimentado en continua o modulado según la variante del kit; receptor a 3.3/5 V según modelo, salida digital→PA4.
- **Módulo relé**: VCC 5 V, GND común, IN1→PF7, IN2→PF8. Contactos en serie con la alimentación de cada carga.
- **Cargas (buzzer / motor DC)**: alimentadas desde el rail de 5 V o 12 V de la fuente ATX según su tensión nominal, conmutadas por los relés. Con el optoacoplador del módulo, la masa de potencia queda aislada de la lógica.

### Criterios de robustez

- Todos los GND de lógica comunes (referencia única para ADC e I2C).
- Divisor resistivo obligatorio entre la salida AO del MQ-9 (0–5 V) y el ADC (máx. 3.3 V); se verificará la tensión real con multímetro antes de la conexión.
- Relés optoacoplados: la parte de potencia queda aislada del microcontrolador.
- Diodo de rueda libre inherente al módulo relé para las cargas inductivas (motor DC).
- Alarma de gas independiente del armado: una falla de la lógica de intrusión no puede deshabilitar la protección por gas.
- Antirrebote del pulsador por software (MEF de 40 ms), sin componentes adicionales.

## Diagrama de estado de la MEF de la aplicación

![Diagrama de la MEF del sistema](diagrama_mef.svg)

### Descripción de los estados

**1. INICIALIZAR**
- *Entradas:* reset del sistema.
- *Salidas:* LD2 encendido, mensaje LCD "Iniciando modulos".
- Ejecuta `appInit()`: inicialización de GPIO, ADC1, I2C1, UART5, USART3 y drivers. Calibra la referencia del sensor MQ (nivel base de aire limpio). Transición inmediata a DESARMADO.

**2. DESARMADO**
- *Entradas:* pulsación USER validada, comando BT "ARM", nivel de gas.
- *Salidas:* LD2 encendido fijo, LCD muestra nivel de gas y "DESARMADO", relés apagados.
- El sistema monitorea el gas permanentemente pero la barrera IR no genera alarma. Envía estado por BT cuando cambia.

**3. ARMADO**
- *Entradas:* pulsación USER, comando BT "DESARM", nivel de gas, estado de barrera IR.
- *Salidas:* LD1 encendido fijo, LCD "ARMADO" + nivel de gas, relés apagados.
- Vigilancia completa: corte de barrera IR o gas sobre consigna dispara ALARMA. Envía telemetría periódica por BT.

**4. ALARMA**
- *Entradas:* pulsación USER, comandos BT "SILENCIAR"/"DESARM", nivel de gas.
- *Salidas:* LD3 parpadea, buzzer activado (RELE_SIRENA), ventilador activado si el origen es gas (RELE_VENT), LCD indica la causa ("ALARMA: GAS" / "ALARMA: INTRUSION"), notificación BT inmediata.
- El comando "SILENCIAR" apaga solo el buzzer manteniendo el registro del evento; "DESARM" o una pulsación validada retornan a DESARMADO. La alarma por gas no permite retorno mientras el nivel siga sobre la consigna.

## Módulos de software (archivos por periférico)

Los módulos se ubicarán en `Drivers/API/Inc` y `Drivers/API/Src` del proyecto, siguiendo la convención de la cátedra:

| Módulo | Archivos | Función |
|---|---|---|
| GPIO | `API_GPIO.c` / `API_GPIO.h` | LEDs onboard, lectura del pulsador y de la barrera IR, escritura de los relés. Incluye `MX_GPIO_Init()`. *Reutilizado de AFP3.* |
| Retardos | `API_delay.c` / `API_delay.h` | Retardos no bloqueantes base de todas las temporizaciones. *Reutilizado de AFP4.* |
| Antirrebote | `API_debounce.c` / `API_debounce.h` | MEF de 4 estados, validación de 40 ms del pulsador USER. *Reutilizado de AFP5.* |
| Sensor gas | `API_GasMQ.c` / `API_GasMQ.h` | Lectura del canal ADC1_IN0, filtrado y comparación con consigna. *Nuevo.* |
| Display | `API_I2C_LCD.c` / `API_I2C_LCD.h` | Comandos y escritura del LCD 16x2 mediante el adaptador PCF8574 por I2C1. *Nuevo.* |
| Bluetooth | `API_Bluetooth.c` / `API_Bluetooth.h` | Envío de telemetría y recepción de comandos por UART5. *Nuevo.* |
| Aplicación | `API_Alarma.c` / `API_Alarma.h` | MEF principal del sistema y lógica de consignas; usa los módulos anteriores. *Nuevo.* |

## Prototipos de las funciones principales de cada módulo

```c
/* API_GasMQ.h */
typedef uint16_t gasLevel_t;                    /* valor ADC 0-4095 */

void   initGas_MQ(ADC_HandleTypeDef *hadc);     /* configura el ADC a usar */
gasLevel_t readGas_MQ(void);                    /* lectura filtrada del sensor */
bool_t gasAlert_MQ(gasLevel_t nivel);           /* true si supera la consigna */

/* API_I2C_LCD.h */
typedef uint8_t cursor_t;
typedef uint8_t data_t;

void initI2C_LCD(I2C_HandleTypeDef *hi2c);                  /* init del adaptador */
void writeDisplayI2C_LCD(data_t *pData);                    /* escribe cadena */
void setCursorDisplayI2C_LCD(cursor_t fila, cursor_t col);  /* posiciona cursor */
void clearScreenDisplayI2C_LCD(void);                       /* borra pantalla */

/* API_Bluetooth.h */
typedef enum { CMD_ARM, CMD_DESARM, CMD_STATUS, CMD_SILENCE, CMD_NONE } cmdBT_t;

void initBT(UART_HandleTypeDef *huart);           /* configura la UART del BT */
void sendMsgBT(data_t *pData);                    /* envia telemetria/alerta */
cmdBT_t getCmdBT(void);                           /* devuelve ultimo comando recibido */

/* API_Alarma.h */
void appInit(void);                               /* inicializa todos los modulos */
void appUpdate(void);                             /* paso de la MEF en el lazo */
```

Los prototipos de `API_GPIO`, `API_delay` y `API_debounce` ya fueron definidos y verificados en las AFP anteriores (`gpioPin_t`, `writeLedOn_GPIO()`, `toggleLed_GPIO()`, `readButton_GPIO()`, `delayInit()`, `delayRead()`, `delayWrite()`, `debounceFSM_init()`, `debounceFSM_update()`, `readKey()`).

## Estructura de carpetas de los drivers del proyecto

```
Proyecto_Final_Grupo_3_2026/
├── Core/
│   ├── Inc/   (main.h, stm32f4xx_hal_conf.h, ...)
│   └── Src/   (main.c, stm32f4xx_hal_msp.c, ...)
└── Drivers/
    ├── API/
    │   ├── Inc/
    │   │   ├── API_GPIO.h
    │   │   ├── API_delay.h
    │   │   ├── API_debounce.h
    │   │   ├── API_GasMQ.h
    │   │   ├── API_I2C_LCD.h
    │   │   ├── API_Bluetooth.h
    │   │   └── API_Alarma.h
    │   └── Src/
    │       ├── API_GPIO.c
    │       ├── API_delay.c
    │       ├── API_debounce.c
    │       ├── API_GasMQ.c
    │       ├── API_I2C_LCD.c
    │       ├── API_Bluetooth.c
    │       └── API_Alarma.c
    └── STM32F4xx_HAL_Driver/  (HAL oficial ST)
```

## Planificación de las etapas siguientes

- **AFP7 — Diseño de software:** detalle de la arquitectura en capas (aplicación → drivers API → HAL), diagramas de flujo de cada módulo nuevo y especificación completa de la MEF del sistema.
- **AFP8 — Implementación:** codificación en STM32CubeIDE sobre el esqueleto ya creado (`Proyecto_Final_Grupo_3_2026`, con ADC1, I2C1, UART5 y GPIOs ya configurados y compilando), pruebas unitarias por periférico e integración final.

## Repositorio

**https://github.com/ivanplaate-oss/Grupo_3_TDII_2026**

## Conclusiones

El diseño por bloques permitió definir un sistema embebido completo y factible que cumple todos los puntos mínimos del enunciado: comunicación inalámbrica Bluetooth (HC-05), display, señal analógica (sensor MQ-9 por ADC con acondicionamiento de tensión), señales digitales (barrera IR, I2C, UART), módulo de potencia (relés) y cargas reales (sirena y ventilador de extracción). La elección de componentes priorizó el inventario ya disponible en el grupo y la compatibilidad eléctrica con el STM32F429ZITx. La definición temprana de la MEF y de los módulos de software garantiza la reutilización de los drivers desarrollados en las prácticas anteriores y reduce el riesgo en las etapas de implementación.
