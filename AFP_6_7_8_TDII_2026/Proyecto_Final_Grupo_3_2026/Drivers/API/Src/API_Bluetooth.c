/******************************************************************************************************
 * API_Bluetooth.c
 *
 *  Created on : Dec 14, 2026
 *  Author     : Plaate Ivan - Grupo 3 TDII 2026
 *****************************************************************************************************/

/* Includes ************************************************************************/
#include "API_Bluetooth.h"
#include "string.h"

/*Defines *************************************************************************/
#define BT_TX_TIMEOUT_MS	100U	/* Timeout del envio por polling [ms] */
#define BT_RX_IDLE_MS		150U	/* Silencio que despacha el comando sin terminador */

/*Declaration of variables ********************************************************/
static UART_HandleTypeDef * btUart;		/* Manejador de la UART inyectado en la init */
static char rxBuffer[BT_CMD_MAX_LEN];	/* Acumulador del comando en recepcion */
static uint8_t rxIndex;					/* Posicion actual dentro de rxBuffer */
static uint32_t rxLastTick;				/* Tick del ultimo byte recibido */
static bool_t cmdReady;					/* Marca: hay un comando completo por leer */
static uint8_t rxByteIt;				/* Buzon de 1 byte para la recepcion por IT */

/* Private functions ***************************************************************/
/**
  * @brief Procesa un byte recibido: lo acumula en el buffer del comando o
  *        marca el comando listo si es un terminador.
  * @param byte: byte recibido por la UART
  * @retval None
  */
static void btProcesarByte(uint8_t byte)
{
	if (byte == '\r' || byte == '\n')
	{
		if (rxIndex > 0)						/* Ignora terminadores vacios */
		{
			rxBuffer[rxIndex] = '\0';
			cmdReady = true;
		}
	}
	else if (!cmdReady && rxIndex < BT_CMD_MAX_LEN - 1U)
	{
		rxBuffer[rxIndex++] = (char)byte;
		rxLastTick = HAL_GetTick();
	}
	else if (!cmdReady)
	{
		rxIndex = 0;							/* Overflow: descarta el comando corrupto */
	}
}

/**
  * @brief Callback de recepcion por interrupcion (HAL): cada byte entrante
  *        se procesa de inmediato y se rearma la recepcion. Vida en el
  *        driver porque la ISR le pertenece a la UART del modulo BT.
  * @param huart: UART que disparo la interrupcion
  * @retval None
  */
void HAL_UART_RxCpltCallback(UART_HandleTypeDef * huart)
{
	if (huart == btUart)
	{
		btProcesarByte(rxByteIt);
		HAL_UART_Receive_IT(btUart, &rxByteIt, 1);
	}
}

/**
  * @brief Callback de error de la UART: un overrun no debe matar la
  *        recepcion — se rearma el canal IT.
  * @param huart: UART que reporto el error
  * @retval None
  */
void HAL_UART_ErrorCallback(UART_HandleTypeDef * huart)
{
	if (huart == btUart)
		HAL_UART_Receive_IT(btUart, &rxByteIt, 1);
}

/*** Function definition ***********************************************************/
/**
  * @brief Inicializa el driver Bluetooth registrando el manejador de la UART,
  *        habilitando su interrupcion de recepcion y arrancando el canal IT.
  * @param huart: puntero al manejador de la UART (ej. &huart5)
  * @retval None
  */
void btInit(UART_HandleTypeDef * huart)
{
	btUart = huart;
	rxIndex = 0;
	rxLastTick = 0;
	cmdReady = false;
	rxBuffer[0] = '\0';

	/* Recepcion por interrupcion: los bytes entran al buffer en la ISR sin
	 * depender del ritmo del lazo principal (evita perdidas por overrun). */
	HAL_NVIC_SetPriority(UART5_IRQn, 6, 0);
	HAL_NVIC_EnableIRQ(UART5_IRQn);
	HAL_UART_Receive_IT(btUart, &rxByteIt, 1);
}

/**
  * @brief Envia una cadena de texto hacia el dispositivo BT emparejado
  *        (típicamente la app "Bluetooth Terminal" del celular).
  * @param texto: cadena terminada en '\0' a transmitir
  * @retval bool_t: true si la transmision se completo, false si hubo error
  */
bool_t btSend(const char * texto)
{
	return (HAL_UART_Transmit(btUart, (uint8_t *)texto,
							  (uint16_t)strlen(texto), BT_TX_TIMEOUT_MS) == HAL_OK);
}

/**
  * @brief Tarea de recepcion no bloqueante. Debe llamarse en cada iteracion
  *        del lazo principal: intenta leer UN byte de la UART sin esperar
  *        (timeout 0) y lo acumula en el buffer del comando.
  *        La recepcion es por interrupcion (HAL_UART_RxCpltCallback); aca solo
  *        se despacha por silencio de linea: si el buffer tiene bytes y no
  *        llega nada en BT_RX_IDLE_MS el comando se toma como completo
  *        (apps que no envian '\n').
  * @retval None
  */
void btUpdate(void)
{
	if (rxIndex > 0 && !cmdReady &&
		(HAL_GetTick() - rxLastTick) >= BT_RX_IDLE_MS)
	{
		rxBuffer[rxIndex] = '\0';
		cmdReady = true;
	}
}

/**
  * @brief Copia el ultimo comando completo recibido y libera la marca.
  *        Devuelve true una sola vez por cada comando recibido.
  * @param comando: buffer destino donde se copia el comando (sin terminador)
  * @param maxLen: capacidad del buffer destino
  * @retval bool_t: true si habia un comando pendiente de leer
  */
bool_t btReadCommand(char * comando, uint8_t maxLen)
{
	if (!cmdReady)
		return false;

	strncpy(comando, rxBuffer, maxLen - 1U);
	comando[maxLen - 1U] = '\0';
	rxIndex = 0;
	cmdReady = false;
	return true;
}
