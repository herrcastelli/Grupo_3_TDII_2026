/* USER CODE BEGIN Header */
/**
  ******************************************************************************
  * @file           : main.c
  * @brief          : Main program body
  ******************************************************************************
  * Proyecto_Final_Grupo_3_2026 - AFP6-AFP8 - Alarma ambiental con acceso
  * Bluetooth
  *
  * Sistema embebido de alarma ambiental para la NUCLEO-F429ZI:
  *   - Sensor de gas MQ-9 por ADC1_IN0 (PA0) con divisor resistivo 10k/20k
  *   - Barrera IR HW-201 por entrada digital (PA4), activo-baja, alim. 3.3V
  *   - Display LCD 16x2 con adaptador I2C PCF8574 en I2C1 (PB6/PB9)
  *   - Modulo Bluetooth BLE (puente serie) por UART5 (PC12/PD2), RX por IT
  *   - Modulo de reles HL-52: sirena y extractor por PF8/PF7 (open-drain)
  *   - Boton USER con antirrebote (API_debounce) para armar/desarmar
  *   - LEDs de estado con API_GPIO y retardos no bloqueantes con API_delay
  *
  * Lazo principal: elabora las entradas fisicas -> MEF de alarma pura
  * (API_Alarma) -> refleja las salidas en el hardware.
  * Comandos por Bluetooth: ARM / DESARM / SILENCE / STATUS.
  ******************************************************************************
  * @attention
  *
  * Copyright (c) 2026 STMicroelectronics.
  * All rights reserved.
  *
  * This software is licensed under terms that can be found in the LICENSE file
  * in the root directory of this software component.
  * If no LICENSE file comes with this software, it is provided AS-IS.
  *
  ******************************************************************************
  */
/* USER CODE END Header */
/* Includes ------------------------------------------------------------------*/
#include "main.h"
#include "string.h"
#include "stdio.h"
#include "API_GPIO.h"
#include "API_delay.h"
#include "API_debounce.h"
#include "API_Actuadores.h"
#include "API_GasMQ.h"
#include "API_I2C_LCD.h"
#include "API_Bluetooth.h"
#include "API_Alarma.h"

/* Private includes ----------------------------------------------------------*/
/* USER CODE BEGIN Includes */

/* USER CODE END Includes */

/* Private typedef -----------------------------------------------------------*/
/* USER CODE BEGIN PTD */

/* USER CODE END PTD */

/* Private define ------------------------------------------------------------*/
/* USER CODE BEGIN PD */
#define LED_COUNT		3		/* Cantidad de leds del vector: extensible a mas leds */
#define GAS_UMBRAL		1200	/* Umbral ADC de alarma por gas (0..4095). Calibrado en
								 * maqueta: aire limpio 464, pico con alcohol a 12cm 2679.
								 * ~2.5x sobre baseline (margen a deriva del MQ-9) y ~45%
								 * del pico medido (dispara con estimulos mas debiles). */
#define GAS_MUESTREO_MS	100		/* Periodo de muestreo del sensor MQ [ms] */
#define GAS_MUESTRAS	16		/* Lecturas promediadas por muestreo (filtro antiruido) */
#define LCD_REFRESH_MS	500		/* Periodo de refresco del display [ms] */
#define LCD_COLS		16		/* Ancho del display 16x2 [columnas] */

/* Comandos aceptados por el puerto serie Bluetooth */
#define BT_CMD_ARM		"ARM"
#define BT_CMD_DESARM	"DESARM"
#define BT_CMD_SILENCE	"SILENCE"
#define BT_CMD_STATUS	"STATUS"

/* Tonos de confirmacion: pitidos del rele de sirena por transicion de la MEF */
#define BEEP_ARM_N		2		/* Armado: dos pitidos cortos */
#define BEEP_ARM_TON	80		/* Duracion de cada pitido de armado [ms] */
#define BEEP_ARM_TOFF	80		/* Silencio entre pitidos de armado [ms] */
#define BEEP_DESARM_N	1		/* Desarmado: un pitido largo */
#define BEEP_DESARM_TON	400		/* Duracion del pitido de desarmado [ms] */
/* USER CODE END PD */

/* Private macro -------------------------------------------------------------*/
/* USER CODE BEGIN PM */

/* USER CODE END PM */

/* Private variables ---------------------------------------------------------*/

ETH_TxPacketConfig TxConfig;
ETH_DMADescTypeDef  DMARxDscrTab[ETH_RX_DESC_CNT]; /* Ethernet Rx DMA Descriptors */
ETH_DMADescTypeDef  DMATxDscrTab[ETH_TX_DESC_CNT]; /* Ethernet Tx DMA Descriptors */

ADC_HandleTypeDef hadc1;

ETH_HandleTypeDef heth;

I2C_HandleTypeDef hi2c1;

UART_HandleTypeDef huart5;
UART_HandleTypeDef huart3;

PCD_HandleTypeDef hpcd_USB_OTG_FS;

/* USER CODE BEGIN PV */
/* Vector de leds de la placa: con este formato la app queda general y puede
 * extenderse a mas leds con minimas modificaciones (solo agregar elementos) */
led_t leds[LED_COUNT] = {
	{LD1_GPIO_Port, LD1_Pin},
	{LD2_GPIO_Port, LD2_Pin},
	{LD3_GPIO_Port, LD3_Pin}
};

const button_t userButton = {USER_Btn_GPIO_Port, USER_Btn_Pin};
const gpioPin_t releSirena = {RELE_SIRENA_GPIO_Port, RELE_SIRENA_Pin};
const gpioPin_t releVent   = {RELE_VENT_GPIO_Port, RELE_VENT_Pin};
/* Barrera IR HW-201: entrada digital activo-baja (OUT=LOW al detectar),
 * alimentada a 3.3V porque PA4 es TTa. La inversion se hace al elaborar
 * la entrada .intruso de la MEF. */
const button_t barreraIR    = {BARRERA_IR_GPIO_Port, BARRERA_IR_Pin};

static delay_t gasDelay;			/* Periodo de muestreo del MQ-9 */
static delay_t lcdDelay;			/* Periodo de refresco del LCD */
static uint16_t gasNivel = 0;		/* Ultima lectura filtrada del sensor de gas */
static bool_t lcdOk = false;		/* El LCD respondio en el bus I2C */

/* Feedback sonoro del rele de sirena: patron de pitidos por cambio de
 * estado de la MEF (armado/desarmado), no bloqueante con API_delay */
static delay_t  beepDelay;		/* Duracion de la fase actual (on/off) */
static uint8_t  beepPitidos;		/* Pitidos que faltan por sonar */
static bool_t   beepEncendido;	/* Fase actual: true = rele energizado */
static tick_t   beepTOn;		/* Duracion del pulso activo */
static tick_t   beepTOff;		/* Duracion del silencio entre pitidos */
/* USER CODE END PV */

/* Private function prototypes -----------------------------------------------*/
void SystemClock_Config(void);
/* El prototipo de MX_GPIO_Init() paso al driver: ver API_GPIO.h */
static void MX_ADC1_Init(void);
static void MX_ETH_Init(void);
static void MX_I2C1_Init(void);
static void MX_UART5_UART_Init(void);
static void MX_USART3_UART_Init(void);
static void MX_USB_OTG_FS_PCD_Init(void);
/* USER CODE BEGIN PFP */
static void refrescarLCD(void);
static void enviarEstadoBT(void);
static void actualizarLeds(void);
static const char * textoEstado(alarmaState_t est);
static void beepStart(uint8_t n, tick_t tOn, tick_t tOff);
static bool_t beepUpdate(void);
/* USER CODE END PFP */

/* Private user code ---------------------------------------------------------*/
/* USER CODE BEGIN 0 */
/**
  * @brief Dispara una secuencia de pitidos en el rele de la sirena.
  * @param n: cantidad de pitidos
  * @param tOn: duracion de cada pitido [ms]
  * @param tOff: duracion del silencio entre pitidos [ms]
  * @retval None
  */
static void beepStart(uint8_t n, tick_t tOn, tick_t tOff)
{
	beepPitidos = n;
	beepTOn = tOn;
	beepTOff = tOff;
	beepEncendido = true;
	delayInit(&beepDelay, tOn);
	delayRead(&beepDelay);							/* Arranca el conteo */
}

/**
  * @brief Maquina de estados del pitido: alterna la fase on/off segun el
  *        delay hasta agotar los pitidos. Llamar en cada iteracion.
  * @retval bool_t: true si el rele debe quedar energizado en este ciclo
  */
static bool_t beepUpdate(void)
{
	if (beepPitidos == 0)
		return false;

	if (delayRead(&beepDelay))
	{
		if (beepEncendido)
		{
			beepEncendido = false;
			if (--beepPitidos > 0)
			{
				delayInit(&beepDelay, beepTOff);
				delayRead(&beepDelay);
			}
		}
		else
		{
			beepEncendido = true;
			delayInit(&beepDelay, beepTOn);
			delayRead(&beepDelay);
		}
	}
	return beepEncendido;
}
/* USER CODE END 0 */

/**
  * @brief  The application entry point.
  * @retval int
  */
int main(void)
{

  /* USER CODE BEGIN 1 */

  /* USER CODE END 1 */

  /* MCU Configuration--------------------------------------------------------*/

  /* Reset of all peripherals, Initializes the Flash interface and the Systick. */
  HAL_Init();

  /* USER CODE BEGIN Init */

  /* USER CODE END Init */

  /* Configure the system clock */
  SystemClock_Config();

  /* USER CODE BEGIN SysInit */

  /* USER CODE END SysInit */

  /* Initialize all configured peripherals */
  MX_GPIO_Init();
  MX_ADC1_Init();
  MX_ETH_Init();
  MX_I2C1_Init();
  MX_UART5_UART_Init();
  MX_USART3_UART_Init();
  MX_USB_OTG_FS_PCD_Init();
  /* USER CODE BEGIN 2 */
  /* ---- Inicializacion de los drivers de la aplicacion ------------------------ */
  debounceFSM_init();
  gasMQInit(&hadc1, ADC_CHANNEL_0);
  btInit(&huart5);
  /* Las cargas quedaron cableadas cruzadas en el modulo HL-52: el buzzer
   * esta en el rele de IN2 (RELE_VENT/PF8) y el motor en el de IN1
   * (RELE_SIRENA/PF7). Se compensa intercambiando los pines inyectados. */
  actuadoresInit(releVent, releSirena);
  lcdOk = lcdInit(&hi2c1, LCD_ADDR_PCF8574);
  alarmaInit();

  delayInit(&gasDelay, GAS_MUESTREO_MS);
  delayInit(&lcdDelay, LCD_REFRESH_MS);
  if (lcdOk)
  {
	  lcdPrint(" ALARMA AMBIENTAL");
	  lcdSetCursor(0, 1);
	  lcdPrint(" INICIANDO...");
  }
  /* USER CODE END 2 */

  /* Infinite loop */
  /* USER CODE BEGIN WHILE */
  while (1)
  {
	  /* ---- 1. Elaboracion de entradas -------------------------------------- */
	  debounceFSM_update(readButton_GPIO(userButton));	/* MEF antirrebote 40 ms */
	  btUpdate();										/* Despacho BT por silencio */

	  if (delayRead(&gasDelay))							/* Muestreo periodico del MQ-9 */
		  gasNivel = gasMQReadAvg(GAS_MUESTRAS);

	  /* Comando BT completo -> eventos para la MEF */
	  char comando[BT_CMD_MAX_LEN];
	  bool_t cmdArm = false, cmdDesarm = false, cmdSilence = false;
	  if (btReadCommand(comando, sizeof(comando)))
	  {
		  if (strcmp(comando, BT_CMD_ARM) == 0)			cmdArm = true;
		  else if (strcmp(comando, BT_CMD_DESARM) == 0)	cmdDesarm = true;
		  else if (strcmp(comando, BT_CMD_SILENCE) == 0)	cmdSilence = true;
		  else if (strcmp(comando, BT_CMD_STATUS) == 0)	enviarEstadoBT();
	  }

	  /* ---- 2. Maquina de estados de la alarma (logica pura) ---------------- */
	  const alarmaInputs_t entradas = {
		  .boton        = readKey(),
		  .cmdArm       = cmdArm,
		  .cmdDesarm    = cmdDesarm,
		  .cmdSilence   = cmdSilence,
		  .gasDetectado = (gasNivel > GAS_UMBRAL),
		  .intruso      = !readButton_GPIO(barreraIR)	/* HW-201 activo-bajo */
	  };
	  alarmaOutputs_t salidas;
	  const alarmaState_t estPrev = alarmaEstado();
	  alarmaUpdate(&entradas, &salidas);

	  /* Tono de confirmacion por transicion de la MEF (cualquier origen:
	   * BT o pulsador): ARMADO = bip-bip, DESARMADO = biiiip.
	   * El desarmado suena desde ARMADO y desde ALARMA; el unico paso a
	   * DESARMADO sin tono es el arranque (INICIALIZAR). */
	  if (alarmaEstado() != estPrev)
	  {
		  if (alarmaEstado() == ALARMA_ARMADO)
			  beepStart(BEEP_ARM_N, BEEP_ARM_TON, BEEP_ARM_TOFF);
		  else if (alarmaEstado() == ALARMA_DESARMADO &&
				   estPrev != ALARMA_INICIALIZAR)
			  beepStart(BEEP_DESARM_N, BEEP_DESARM_TON, 0);
	  }

	  /* ---- 3. Reflejo de salidas en el hardware ---------------------------- */
	  if (salidas.sirena || beepUpdate())	sirenaOn();	else sirenaOff();
	  if (salidas.ventilador)	ventiladorOn();	else ventiladorOff();

	  if (salidas.notificar)
	  {
		  btSend(salidas.mensaje);
		  btSend("\r\n");
	  }

	  actualizarLeds();

	  /* Refresco periodico del display */
	  if (delayRead(&lcdDelay))
		  refrescarLCD();
    /* USER CODE END WHILE */

    /* USER CODE BEGIN 3 */
  }
  /* USER CODE END 3 */
}

/**
  * @brief System Clock Configuration
  * @retval None
  */
void SystemClock_Config(void)
{
  RCC_OscInitTypeDef RCC_OscInitStruct = {0};
  RCC_ClkInitTypeDef RCC_ClkInitStruct = {0};

  /** Configure the main internal regulator output voltage
  */
  __HAL_RCC_PWR_CLK_ENABLE();
  __HAL_PWR_VOLTAGESCALING_CONFIG(PWR_REGULATOR_VOLTAGE_SCALE1);

  /** Initializes the RCC Oscillators according to the specified parameters
  * in the RCC_OscInitTypeDef structure.
  */
  RCC_OscInitStruct.OscillatorType = RCC_OSCILLATORTYPE_HSE;
  RCC_OscInitStruct.HSEState = RCC_HSE_BYPASS;
  RCC_OscInitStruct.PLL.PLLState = RCC_PLL_ON;
  RCC_OscInitStruct.PLL.PLLSource = RCC_PLLSOURCE_HSE;
  RCC_OscInitStruct.PLL.PLLM = 4;
  RCC_OscInitStruct.PLL.PLLN = 168;
  RCC_OscInitStruct.PLL.PLLP = RCC_PLLP_DIV2;
  RCC_OscInitStruct.PLL.PLLQ = 7;
  if (HAL_RCC_OscConfig(&RCC_OscInitStruct) != HAL_OK)
  {
    Error_Handler();
  }

  /** Initializes the CPU, AHB and APB buses clocks
  */
  RCC_ClkInitStruct.ClockType = RCC_CLOCKTYPE_HCLK|RCC_CLOCKTYPE_SYSCLK
                              |RCC_CLOCKTYPE_PCLK1|RCC_CLOCKTYPE_PCLK2;
  RCC_ClkInitStruct.SYSCLKSource = RCC_SYSCLKSOURCE_PLLCLK;
  RCC_ClkInitStruct.AHBCLKDivider = RCC_SYSCLK_DIV1;
  RCC_ClkInitStruct.APB1CLKDivider = RCC_HCLK_DIV4;
  RCC_ClkInitStruct.APB2CLKDivider = RCC_HCLK_DIV2;

  if (HAL_RCC_ClockConfig(&RCC_ClkInitStruct, FLASH_LATENCY_5) != HAL_OK)
  {
    Error_Handler();
  }
}

/**
  * @brief ADC1 Initialization Function
  * @param None
  * @retval None
  */
static void MX_ADC1_Init(void)
{

  /* USER CODE BEGIN ADC1_Init 0 */

  /* USER CODE END ADC1_Init 0 */

  ADC_ChannelConfTypeDef sConfig = {0};

  /* USER CODE BEGIN ADC1_Init 1 */

  /* USER CODE END ADC1_Init 1 */

  /** Configure the global features of the ADC (Clock, Resolution, Data Alignment and number of conversion)
  */
  hadc1.Instance = ADC1;
  hadc1.Init.ClockPrescaler = ADC_CLOCK_SYNC_PCLK_DIV4;
  hadc1.Init.Resolution = ADC_RESOLUTION_12B;
  hadc1.Init.ScanConvMode = DISABLE;
  hadc1.Init.ContinuousConvMode = DISABLE;
  hadc1.Init.DiscontinuousConvMode = DISABLE;
  hadc1.Init.ExternalTrigConvEdge = ADC_EXTERNALTRIGCONVEDGE_NONE;
  hadc1.Init.ExternalTrigConv = ADC_SOFTWARE_START;
  hadc1.Init.DataAlign = ADC_DATAALIGN_RIGHT;
  hadc1.Init.NbrOfConversion = 1;
  hadc1.Init.DMAContinuousRequests = DISABLE;
  hadc1.Init.EOCSelection = ADC_EOC_SINGLE_CONV;
  if (HAL_ADC_Init(&hadc1) != HAL_OK)
  {
    Error_Handler();
  }

  /** Configure for the selected ADC regular channel its corresponding rank in the sequencer and its sample time.
  */
  sConfig.Channel = ADC_CHANNEL_0;
  sConfig.Rank = 1;
  sConfig.SamplingTime = ADC_SAMPLETIME_3CYCLES;
  if (HAL_ADC_ConfigChannel(&hadc1, &sConfig) != HAL_OK)
  {
    Error_Handler();
  }
  /* USER CODE BEGIN ADC1_Init 2 */

  /* USER CODE END ADC1_Init 2 */

}

/**
  * @brief ETH Initialization Function
  * @param None
  * @retval None
  */
static void MX_ETH_Init(void)
{

  /* USER CODE BEGIN ETH_Init 0 */

  /* USER CODE END ETH_Init 0 */

   static uint8_t MACAddr[6];

  /* USER CODE BEGIN ETH_Init 1 */

  /* USER CODE END ETH_Init 1 */
  heth.Instance = ETH;
  MACAddr[0] = 0x00;
  MACAddr[1] = 0x80;
  MACAddr[2] = 0xE1;
  MACAddr[3] = 0x00;
  MACAddr[4] = 0x00;
  MACAddr[5] = 0x00;
  heth.Init.MACAddr = &MACAddr[0];
  heth.Init.MediaInterface = HAL_ETH_RMII_MODE;
  heth.Init.TxDesc = DMATxDscrTab;
  heth.Init.RxDesc = DMARxDscrTab;
  heth.Init.RxBuffLen = 1524;

  /* USER CODE BEGIN MACADDRESS */

  /* USER CODE END MACADDRESS */

  if (HAL_ETH_Init(&heth) != HAL_OK)
  {
    Error_Handler();
  }

  memset(&TxConfig, 0 , sizeof(ETH_TxPacketConfig));
  TxConfig.Attributes = ETH_TX_PACKETS_FEATURES_CSUM | ETH_TX_PACKETS_FEATURES_CRCPAD;
  TxConfig.ChecksumCtrl = ETH_CHECKSUM_IPHDR_PAYLOAD_INSERT_PHDR_CALC;
  TxConfig.CRCPadCtrl = ETH_CRC_PAD_INSERT;
  /* USER CODE BEGIN ETH_Init 2 */

  /* USER CODE END ETH_Init 2 */

}

/**
  * @brief I2C1 Initialization Function
  * @param None
  * @retval None
  */
static void MX_I2C1_Init(void)
{

  /* USER CODE BEGIN I2C1_Init 0 */

  /* USER CODE END I2C1_Init 0 */

  /* USER CODE BEGIN I2C1_Init 1 */

  /* USER CODE END I2C1_Init 1 */
  hi2c1.Instance = I2C1;
  hi2c1.Init.ClockSpeed = 100000;
  hi2c1.Init.DutyCycle = I2C_DUTYCYCLE_2;
  hi2c1.Init.OwnAddress1 = 0;
  hi2c1.Init.AddressingMode = I2C_ADDRESSINGMODE_7BIT;
  hi2c1.Init.DualAddressMode = I2C_DUALADDRESS_DISABLE;
  hi2c1.Init.OwnAddress2 = 0;
  hi2c1.Init.GeneralCallMode = I2C_GENERALCALL_DISABLE;
  hi2c1.Init.NoStretchMode = I2C_NOSTRETCH_DISABLE;
  if (HAL_I2C_Init(&hi2c1) != HAL_OK)
  {
    Error_Handler();
  }
  /* USER CODE BEGIN I2C1_Init 2 */

  /* USER CODE END I2C1_Init 2 */

}

/**
  * @brief UART5 Initialization Function
  * @param None
  * @retval None
  */
static void MX_UART5_UART_Init(void)
{

  /* USER CODE BEGIN UART5_Init 0 */

  /* USER CODE END UART5_Init 0 */

  /* USER CODE BEGIN UART5_Init 1 */

  /* USER CODE END UART5_Init 1 */
  huart5.Instance = UART5;
  huart5.Init.BaudRate = 9600;
  huart5.Init.WordLength = UART_WORDLENGTH_8B;
  huart5.Init.StopBits = UART_STOPBITS_1;
  huart5.Init.Parity = UART_PARITY_NONE;
  huart5.Init.Mode = UART_MODE_TX_RX;
  huart5.Init.HwFlowCtl = UART_HWCONTROL_NONE;
  huart5.Init.OverSampling = UART_OVERSAMPLING_16;
  if (HAL_UART_Init(&huart5) != HAL_OK)
  {
    Error_Handler();
  }
  /* USER CODE BEGIN UART5_Init 2 */

  /* USER CODE END UART5_Init 2 */

}

/**
  * @brief USART3 Initialization Function
  * @param None
  * @retval None
  */
static void MX_USART3_UART_Init(void)
{

  /* USER CODE BEGIN USART3_Init 0 */

  /* USER CODE END USART3_Init 0 */

  /* USER CODE BEGIN USART3_Init 1 */

  /* USER CODE END USART3_Init 1 */
  huart3.Instance = USART3;
  huart3.Init.BaudRate = 115200;
  huart3.Init.WordLength = UART_WORDLENGTH_8B;
  huart3.Init.StopBits = UART_STOPBITS_1;
  huart3.Init.Parity = UART_PARITY_NONE;
  huart3.Init.Mode = UART_MODE_TX_RX;
  huart3.Init.HwFlowCtl = UART_HWCONTROL_NONE;
  huart3.Init.OverSampling = UART_OVERSAMPLING_16;
  if (HAL_UART_Init(&huart3) != HAL_OK)
  {
    Error_Handler();
  }
  /* USER CODE BEGIN USART3_Init 2 */

  /* USER CODE END USART3_Init 2 */

}

/**
  * @brief USB_OTG_FS Initialization Function
  * @param None
  * @retval None
  */
static void MX_USB_OTG_FS_PCD_Init(void)
{

  /* USER CODE BEGIN USB_OTG_FS_Init 0 */

  /* USER CODE END USB_OTG_FS_Init 0 */

  /* USER CODE BEGIN USB_OTG_FS_Init 1 */

  /* USER CODE END USB_OTG_FS_Init 1 */
  hpcd_USB_OTG_FS.Instance = USB_OTG_FS;
  hpcd_USB_OTG_FS.Init.dev_endpoints = 4;
  hpcd_USB_OTG_FS.Init.speed = PCD_SPEED_FULL;
  hpcd_USB_OTG_FS.Init.dma_enable = DISABLE;
  hpcd_USB_OTG_FS.Init.phy_itface = PCD_PHY_EMBEDDED;
  hpcd_USB_OTG_FS.Init.Sof_enable = ENABLE;
  hpcd_USB_OTG_FS.Init.low_power_enable = DISABLE;
  hpcd_USB_OTG_FS.Init.lpm_enable = DISABLE;
  hpcd_USB_OTG_FS.Init.vbus_sensing_enable = ENABLE;
  hpcd_USB_OTG_FS.Init.use_dedicated_ep1 = DISABLE;
  if (HAL_PCD_Init(&hpcd_USB_OTG_FS) != HAL_OK)
  {
    Error_Handler();
  }
  /* USER CODE BEGIN USB_OTG_FS_Init 2 */

  /* USER CODE END USB_OTG_FS_Init 2 */

}

/* USER CODE BEGIN 4 */
/**
  * @brief Texto asociado a cada estado de la MEF (orden = alarmaState_t).
  * @param est: estado de la alarma
  * @retval puntero al string constante
  */
static const char * textoEstado(alarmaState_t est)
{
	static const char * const textos[] = {
		"INICIANDO", "DESARMADO", "ARMADO", "ALARMA"
	};
	return textos[est];
}

/**
  * @brief Refleja el estado de la MEF en los leds de la placa:
  *        LD1 = desarmado, LD2 = armado, LD3 = alarma (parpadeante).
  * @retval None
  */
static void actualizarLeds(void)
{
	switch (alarmaEstado())
	{
	case ALARMA_DESARMADO:
		writeLedOn_GPIO(leds[0]);  writeLedOff_GPIO(leds[1]); writeLedOff_GPIO(leds[2]);
		break;
	case ALARMA_ARMADO:
		writeLedOff_GPIO(leds[0]); writeLedOn_GPIO(leds[1]);  writeLedOff_GPIO(leds[2]);
		break;
	case ALARMA_ALARMA:
		writeLedOff_GPIO(leds[0]); writeLedOff_GPIO(leds[1]); toggleLed_GPIO(leds[2]);
		break;
	default:
		break;
	}
}

/**
  * @brief Refresca el contenido del LCD con el estado de la MEF y el nivel de gas.
  *        Se llama periodicamente (LCD_REFRESH_MS) si el display respondio en el init.
  * @retval None
  */
static void refrescarLCD(void)
{
	if (!lcdOk)
		return;

	char linea[LCD_COLS + 1];

	lcdSetCursor(0, 0);
	snprintf(linea, sizeof(linea), "%-*s", LCD_COLS,
			 alarmaEstado() == ALARMA_ALARMA ? "ALARMA!" : textoEstado(alarmaEstado()));
	lcdPrint(linea);

	lcdSetCursor(0, 1);
	snprintf(linea, sizeof(linea), "Gas:%-*u", LCD_COLS - 4, (unsigned int)gasNivel);
	lcdPrint(linea);
}

/**
  * @brief Envia por Bluetooth el estado actual del sistema (comando STATUS).
  * @retval None
  */
static void enviarEstadoBT(void)
{
	char estado[64];
	snprintf(estado, sizeof(estado), "ESTADO: %s | GAS: %u\r\n",
			 textoEstado(alarmaEstado()), (unsigned int)gasNivel);
	btSend(estado);
}

/**
  * @brief Implementada por la aplicacion (declarada en API_debounce.h).
  *        El evento de pulsacion se consume por readKey() en el lazo principal,
  *        por eso estas acciones quedan vacias en esta aplicacion.
  * @retval None
  */
void buttonPressed(void)
{
}

/**
  * @brief Implementada por la aplicacion (declarada en API_debounce.h).
  *        Ver buttonPressed().
  * @retval None
  */
void buttonReleased(void)
{
}
/* USER CODE END 4 */

/**
  * @brief  This function is executed in case of error occurrence.
  * @retval None
  */
void Error_Handler(void)
{
  /* USER CODE BEGIN Error_Handler_Debug */
  /* User can add his own implementation to report the HAL error return state */
  __disable_irq();
  while (1)
  {
  }
  /* USER CODE END Error_Handler_Debug */
}

#ifdef  USE_FULL_ASSERT
/**
  * @brief  Reports the name of the source file and the source line number
  *         where the assert_param error has occurred.
  * @param  file: pointer to the source file name
  * @param  line: assert_param error line source number
  * @retval None
  */
void assert_failed(uint8_t *file, uint32_t line)
{
  /* USER CODE BEGIN 6 */
  /* User can add his own implementation to report the file name and line number,
     ex: printf("Wrong parameters value: file %s on line %d\r\n", file, line) */
  /* USER CODE END 6 */
}
#endif /* USE_FULL_ASSERT */
