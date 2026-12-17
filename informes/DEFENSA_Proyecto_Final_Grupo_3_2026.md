# Defensa del Proyecto Final — Alarma Ambiental con Acceso Bluetooth

**Grupo 3 — Técnicas Digitales II — 2026 — NUCLEO-F429ZI**

Integrantes: Plaate Iván (leg. 57363) · Propato De Castelli Hernán (leg. 48834) · Iratchet Franco (leg. 48346) · Molina Angel (leg. 48396)

> Guía para entender el proyecto completo: qué hace, cómo está armado y
> por qué cada decisión técnica. Pensada para repasar antes de la defensa.
> **El profe pregunta mucho sobre el CÓDIGO: la mitad de este documento
> es filosofía de programación e implementación.**

---

## 1. El proyecto en 30 segundos

Es una **alarma ambiental** como la de una casa: detecta **gas** (MQ-9) e
**intrusión** (barrera IR), muestra el estado en un **LCD**, acciona una
**sirena** (buzzer) y un **extractor** (motor) por relés, y se maneja
**desde el celular por Bluetooth** o con el botón USER de la placa.

Montado en una maqueta MDF que simula una habitación con la central de
alarma adosada a la pared — como una instalación real.

## 2. Qué hace (comportamiento visible)

| Estado | Qué pasa |
|---|---|
| **INICIANDO** | Mensaje en el LCD al energizar; pasa solo a DESARMADO |
| **DESARMADO** | LD1 encendido. El gas se monitorea siempre; la barrera no dispara |
| **ARMADO** | LD2 encendido + **bip-bip** (2 pitidos de 80 ms). La barrera ya dispara |
| **ALARMA** | LD3 parpadea, LCD muestra `ALARMA!`, suena sirena + gira extractor, notifica por BT |

Comandos BT (app BLE, característica FFE1): `ARM`, `DESARM`, `SILENCE`, `STATUS`.

Reglas de la MEF que el profe puede preguntar:

- La **barrera solo dispara en ARMADO** (una alarma desarmada no puede sonar por intrusión).
- El **gas dispara SIEMPRE** (incluso desarmado) — es un riesgo que no espera a que armes.
- `SILENCE` **no es desarmar**: apaga la sirena pero el extractor sigue y el sistema sigue en alarma.
- `DESARM` desde alarma da un **biiiip** (400 ms). Si la alarma fue por gas y el gas sigue presente → **rechaza**: `NO DESARMA: GAS PRESENTE`. Hay que ventilar primero.
- Los tonos suenan por **transición de estado**, no por el comando — entonces suenan igual si armás por BT o con el botón USER.

## 3. El hardware — componentes y por qué cada conexión

| Componente | Rol | Conexión al MCU | Detalle crítico |
|---|---|---|---|
| NUCLEO-F429ZI | Central | — | Cortex-M4F @ 180 MHz |
| MQ-9 (gas) | Sensor analógico | AO → **divisor 10k/20k** → PA0 (ADC) | El AO llega a ~5V y el ADC aguanta 3.3V → divisor ×0.66 obligatorio |
| HW-201 (barrera IR) | Sensor digital | OUT → PA4 | **Activo-bajo**: OUT=0V detecta, 3.26V libre. Alimentado a **3.3V** porque PA4 es TTa (no tolera 5V) |
| LCD 16×2 + PCF8574 | Display | I2C1: PB6(SCL)/PB9(SDA) | Backpack a 5V, dirección **0x27** (medida con scanner) |
| Módulo BLE (tipo JDY-31) | Comandos | UART5: PC12(TX)/PD2(RX) @ 9600 | Se vendió como "HC-05" pero es **BLE** — cliente correcto: app BLE terminal, no puerto COM |
| HL-52 (2 relés) | Potencia | IN1→PF7, IN2→PF8 | **Sin jumper JD-VCC** → GPIOs en **open-drain** (ver §7) |
| Buzzer 5V | Sirena | Relé 2 (NO) | **Polarizado** — al revés no suena aunque mida 4.6V |
| Motor DC | Extractor | Relé 1 (NO) | Caja amarilla con reductor |
| ATX | Fuente | Rails 5V/12V, **GND común con la placa** | Sin GND común nada funciona (I2C, UART, todo) |
| USER (PC13) | Botón local | GPIO | Antirrebote 40 ms por software |

**Mapa rápido de pines**: PA0=gas · PA4=barrera · PB6/PB9=I2C LCD · PC12/PD2=UART5 BT · PF7=relé vent · PF8=relé sirena · PC13=USER.

> **Dato**: las cargas quedaron cableadas cruzadas (buzzer en IN1, motor en IN2).
> En vez de recablear, se corrigió **por firmware** invirtiendo los pines en
> `actuadoresInit` — ejemplo de por qué los pines van por parámetro y no
> hardcodeados.

## 4. La arquitectura — las 4 capas

```
APLICACIÓN   main.c  →  única capa que conoce el negocio
DRIVERS API  API_*   →  8 módulos, uno por función/periférico
HAL          HAL_*   →  biblioteca de ST
HARDWARE     MCU + módulos
```

| Driver | Qué hace | API pública |
|---|---|---|
| `API_GPIO` | LEDs, botones, pines; **su `MX_GPIO_Init` vive en el driver**, no en main | `writeLedOn/Off_GPIO`, `toggleLed_GPIO`, `readButton_GPIO` |
| `API_delay` | Retardos **no bloqueantes** sobre `HAL_GetTick` | `delayInit`, `delayRead`, `delayWrite` |
| `API_debounce` | MEF antirrebote 40 ms, **usa API_delay internamente** | `debounceFSM_update`, `readKey` |
| `API_Actuadores` | Relés sirena/ventilador | `sirenaOn/Off`, `ventiladorOn/Off` |
| `API_GasMQ` | ADC del MQ-9: raw, promedio, umbral | `gasMQReadRaw`, `gasMQReadAvg` |
| `API_I2C_LCD` | LCD HD44780 4-bit vía PCF8574 | `lcdInit`, `lcdPrint`, `lcdSetCursor` |
| `API_Bluetooth` | UART del módulo BT: TX + **RX por interrupción** | `btSend`, `btReadCommand`, `btUpdate` |
| `API_Alarma` | **MEF pura** — no toca hardware | `alarmaInit`, `alarmaUpdate`, `alarmaEstado` |

## 5. La filosofía del código — cómo está programado y por qué

**Esta es la sección que el profe más evalúa.** El estilo pedido por la
cátedra se resume en 4 reglas, todas verificables en el código:

### Regla 1 — Un driver = una función bien delimitada

Cada driver es **dueño de su periférico** y nada más: `API_Bluetooth` posee
UART5, `API_GasMQ` posee el canal ADC, `API_I2C_LCD` posee I2C1,
`API_GPIO` posee los GPIO (por eso `MX_GPIO_Init` se movió de `main.c` al
driver). Si dos drivers necesitaran el mismo periférico, el diseño estaría
mal — cada recurso tiene un solo dueño.

### Regla 2 — Portable: nada atado a la placa

Dentro de los `.c` **no hay un solo nombre de pin ni periférico literal**.
Todo llega por parámetro al inicializar:

```c
debounceFSM_init();
gasMQInit(&hadc1, ADC_CHANNEL_0);     /* driver recibe handle + canal */
btInit(&huart5);                    /* driver recibe la UART a usar   */
actuadoresInit(releVent, releSirena);/* driver recibe sus pines        */
lcdOk = lcdInit(&hi2c1, LCD_ADDR_PCF8574);
alarmaInit();
```

Consecuencia real que pudimos aprovechar: al descubrir las cargas cruzadas
de los relés se arregló **intercambiando dos argumentos**, sin tocar el
driver. El estado interno de cada driver vive en variables `static` del
`.c` — encapsulado, invisible desde afuera (equivalente a miembros
privados).

### Regla 3 — Los drivers evolucionan, no se recrean

El proyecto **reutiliza** drivers de las prácticas anteriores tal cual:
`API_GPIO` (AFP3), `API_delay` (AFP4), `API_debounce` (AFP5). Y la
composición es visible: **API_debounce usa API_delay por dentro** (un
`delay_t` para los 40 ms), y la mini-MEF de los pitidos de sirena también
reusa `API_delay`. Un driver es una capa sobre la anterior, no código
duplicado.

### Regla 4 — main.c limpio: solo drivers, nada de HAL en la lógica

En el código de usuario de `main.c` **no hay llamadas HAL ni pines
literales**: todo GPIO pasa por `API_GPIO`, todo timing por `API_delay`,
todo periférico por su driver. Los valores mágicos son `#define` al tope
(`GAS_UMBRAL`, `GAS_MUESTREO_MS`, `BEEP_*`, `BT_CMD_*`, `LCD_COLS`), y los
nombres de pines son los que genera CubeMX (`LD1_Pin`, `USER_Btn_Pin`) —
si el `.ioc` cambia un pin, el código lo sigue.

El `while(1)` lee como el diagrama de flujo:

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

### Los 3 patrones de código que hay que saber explicar

**a) El patrón de delay no bloqueante** (API_delay):

```c
delayInit(&gasDelay, GAS_MUESTREO_MS);     /* carga duracion, NO arranca */
if (delayRead(&gasDelay))                  /* arma al 1er llamado, evalua */
    gasNivel = gasMQReadAvg(GAS_MUESTRAS); /* y rearma solo al cumplirse  */
```

- `delayInit` carga la duración con `running=false` — **no inicia**.
- `delayRead` en el primer llamado guarda `startTime = HAL_GetTick()` y
  arranca; devuelve `true` una sola vez al cumplirse y se rearma.
- Así conviven ~6 delays distintos sobre **un solo SysTick**, sin un solo
  `HAL_Delay`. Si el lazo se bloqueara, morirían el BT, la barrera y el gas.

**b) La MEF pura con structs de inyección** (API_Alarma):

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

El driver recibe un struct con las entradas ya elaboradas y devuelve otro
con las salidas pedidas (`sirena`, `ventilador`, `notificar`, `mensaje`).
**No toca un GPIO**: se puede testear la lógica completa de la alarma en
PC sin placa. `main.c` es el único que sabe que `.intruso` viene de PA4 —
la MEF solo ve "hubo intrusión sí/no".

**c) Recepción serie por interrupción** (API_Bluetooth):

```c
/* En btInit: NVIC habilitado + primer recepcion armada por IT */
HAL_NVIC_EnableIRQ(UART5_IRQn);
HAL_UART_Receive_IT(btUart, &rxByteIt, 1);

/* En stm32f4xx_it.c */
void UART5_IRQHandler(void) { HAL_UART_IRQHandler(&huart5); }

/* En el driver: la ISR le pertenece a su periferico */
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

Cada byte entra al buffer en la ISR sin depender del ritmo del lazo. El
despacho del comando se completa por `\n` **o por silencio de línea de
150 ms** (apps que no mandan terminador) evaluado en `btUpdate()` desde el
lazo — división de responsabilidades: la ISR solo acumula, el lazo decide.

## 6. Los 9 problemas reales que resolvimos

| # | Problema | Causa | Solución |
|---|---|---|---|
| 1 | El "HC-05" no abre puerto COM en Windows | Es un clon **BLE** (JDY-31): no tiene SPP, tiene GATT FFE0/FFE1 | App BLE terminal; firmware sin cambios (puente transparente) |
| 2 | I2C no respondía nada | Backpack con **otra fuente sin GND común** | Unión de tierras |
| 3 | I2C seguía muerto, bus "ocupado" | SCL en **CN7-13 en vez de CN10-13** (conectores distintos); el multímetro medía 5V por el pull-up del backpack | Reubicado al borne correcto |
| 4 | Flag BUSY trabado al arrancar | Falso START en el bus | Rutina de recuperación: 9 pulsos SCL como GPIO + STOP + reset periférico |
| 5 | Barrera no detectaba nada | A 3.3V el preset de fábrica quedaba fuera de rango | Calibración del preset; además era **activo-baja** → inversión en el código |
| 6 | Riesgo de relés medio-activados | El HL-52 **no tiene JD-VCC**: con GPIO 3.3V quedan 1.7V residuales sobre el opto | PF7/PF8 en **open-drain**: en reposo la entrada flota a 5V → 0V en el opto |
| 7 | Buzzer con 4.6V no sonaba | Buzzer activo **polarizado** | Invertir cables |
| 8 | Sirena y motor cruzados | Cargas en los relés opuestos | Swap de pines por firmware |
| 9 | Comandos BT con delay ~30s | (a) parser exigía `\n` que la app no manda → **despacho por silencio 150ms**; (b) RX por polling de 1 byte/iteración perdía bytes cuando el lazo estaba ocupado → **RX por interrupción** | Ambos fixes en API_Bluetooth |

### La historia del #9 (la más jugosa para explicar)

La UART recibe 1 byte cada ~1 ms (9600 baud). El lazo principal tiene tramos
de 10-25 ms (enviar notificaciones BT, escribir el LCD, promediar el ADC).
Con polling, si llegaban bytes durante esos tramos se pisaban en el registro
de recepción → el comando llegaba **roto** → nunca se despachaba → parecía
"que había que esperar 30 segundos". Al pasar el RX a **interrupción**,
cada byte entra al buffer en la ISR sin depender del ritmo del lazo →
comandos en ráfaga, todos atendidos. Es el ejemplo real de por qué los
eventos asíncronos van por interrupción y no por polling.

## 7. Verificación — qué se midió y qué quedó

| Prueba | Resultado |
|---|---|
| Flash por ST-LINK CLI | Descarga verificada ✅ |
| BT | Comandos + notificaciones en ráfaga ✅ |
| LCD | ACK en 0x27, muestra estado + `Gas:####` ✅ |
| Cadena MQ-9 | 530 mV en AO → 343 mV en PA0 (divisor verificado <3% error) ✅ |
| Barrera | 76 mV detección / 3.26 V libre, dispara alarma armado ✅ |
| Relés | Ambos canales, cargas reales, secuencia SILENCE/DESARM ✅ |
| **Calibración gas** | Aire limpio **464**, pico alcohol a 12 cm **2679** → `GAS_UMBRAL=1200` ✅ |
| Seguridad gas | `DESARM` rechazado con gas presente ✅ |

El umbral 1200 = ~2.6× el baseline (absorbe deriva del sensor) y ~45% del
pico (sigue disparando con estímulos más débiles).

## 8. La maqueta

- MDF 3.25 mm, laser CO2. Diseño paramétrico propio (generador Python → DXF),
  versión final `Piezas_Maqueta_Digitales2.dxf` editada a mano para el nesting.
- **Casita-habitación** con techo plano drop-in: el **MQ-9 va empotrado en el
  techo** como detector real (celda asoma adentro, placa atornillada afuera
  con sus 4 agujeros de fábrica).
- HW-201 en el dintel custodiando la entrada; rejilla del extractor como
  **arcos concéntricos con puentes** (nunca se corta el perímetro → el disco
  no cae); grilla acústica + buzzer en el frente del panel.
- Cortada sin compensación de kerf → los encastres cerraron bien.

## 9. Preguntas del profe — de DISEÑO

- **¿Por qué drivers y no todo en main?** Portabilidad y claridad: un driver = una función, nada hardcodeado, la lógica se testea sin placa.
- **¿Por qué la MEF separada?** La lógica pura (entradas→salidas) se verifica sola; main solo "cablea".
- **¿Por qué no `HAL_Delay`?** Bloquearía el lazo: el BT, la barrera y el gas dejarían de atenderse.
- **¿Por qué RX por interrupción?** Polling de 1 byte/iteración pierde bytes cuando el lazo está ocupado (overrun).
- **¿Por qué open-drain en los relés?** Sin JD-VCC, el nivel alto de 3.3V deja 1.7V residuales en el opto; open-drain flota a 5V y apaga limpio.
- **¿Por qué 3.3V en la barrera?** PA4 es TTa: no tolera 5V. El módulo alimentado a 3.3V saca su salida en ese dominio.
- **¿Por qué el divisor en el gas?** El AO del MQ-9 llega a ~5V y el ADC corta en 3.3V.
- **¿Por qué el gas dispara siempre y la barrera no?** El gas es riesgo permanente; la intrusión solo importa con la alarma armada.
- **¿Por qué SILENCE no desarma?** Son intenciones distintas: silenciar ≠ apagar la vigilancia.
- **¿Cómo suenan los tonos sin PWM?** Pitidos del relé de sirena con una mini-MEF no bloqueante (patrón on/off con API_delay).

## 10. Preguntas del profe — de CÓDIGO

- **¿Qué hace `delayInit`?** Carga la duración en el struct y lo deja `running=false`. **NO arranca** — arranca `delayRead` en su primer llamado.
- **¿Y `delayRead`?** Si no corría, arma `startTime=HAL_GetTick()` y sale; evalúa el tiempo cada llamada; al cumplirse devuelve `true` **una vez** y se rearma. Por eso una línea `if(delayRead())` = "cada X ms".
- **¿Cómo funciona el antirrebote?** MEF de 4 estados (UP→FALLING→DOWN→RISING): el flanco se valida solo si el nivel se sostiene 40 ms (con un `delay_t` interno — **driver reusando driver**). `readKey()` devuelve `true` una vez por pulsación válida.
- **¿Dónde vive el estado de cada driver?** En variables `static` del `.c` — privadas del módulo, como miembros privados de una clase.
- **¿Quién inicializa los GPIOs?** `MX_GPIO_Init()` — que **vive en API_GPIO.c**, no en main: el driver es dueño de su periférico.
- **¿Por qué `LD1_Pin` y no `GPIO_PIN_0`?** Los nombres los genera CubeMX desde el `.ioc`; usarlos evita literales y el código sigue al pin si lo remapean.
- **¿Cómo llega un byte BT a un comando?** IRQ → `HAL_UART_RxCpltCallback` → `rxBuffer` → al `\n` o a 150 ms de silencio → `cmdReady` → `btReadCommand` → `strcmp` contra `BT_CMD_*` → flag de la MEF.
- **¿Y si hay overrun en la UART?** `HAL_UART_ErrorCallback` rearma la recepción IT — un byte corrupto no mata el canal.
- **¿Por qué `alarmaUpdate(&entradas, &salidas)` y no funciones de GPIO?** Porque la MEF es lógica pura: no sabe qué pin es la barrera ni qué relé es la sirena — así es portable y testeable.
- **¿Por qué los pines se pasan por parámetro al init?** Para que el driver sirva en otra placa sin editar ni una línea — solo cambia la llamada.
- **¿Cómo se agregaría un LED más?** Un elemento al vector `leds[]` + `LED_COUNT` — la app quedó genérica a propósito.
- **¿Qué pasa si un comando BT llega mientras el lazo está ocupado?** Nada malo — la ISR lo acumula igual; por eso el RX es por interrupción.
- **¿Por qué `beepStart`/`beepUpdate` y no `HAL_Delay(80)`?** El tono sería bloqueante: con delay el sistema se congela 80 ms. La mini-MEF con `delay_t` deja correr todo lo demás mientras "suena".
- **¿Cómo compila el proyecto?** CubeIDE/make sobre HAL F4; el `.ioc` solo genera la inicialización de periféricos — la lógica es toda escrita a mano.

## 11. Números de referencia rápida

- 8 drivers API propios + MEF pura · ~29 KB de firmware · 0 warnings
- UART5 @ 9600 (BT) · I2C1 @ 100 kHz (LCD 0x27) · ADC1 12 bits (MQ-9)
- Gas: muestreo 100 ms, promedio 16, umbral 1200 · LCD: refresco 500 ms
- Antirrebote botón: 40 ms · Despacho BT sin terminador: silencio 150 ms
