/*******************************************************************************************************
 * API_Bluetooth.h
 *
 *  Created on         : Dec 14, 2026
 *  Author             : Plaate Ivan - Grupo 3 TDII 2026
 *  Function of driver : Driver portable para el modulo Bluetooth HC-05,
 *  					 conectado por una UART del microcontrolador. El perfil
 *  					 SPP del modulo convierte el enlace BT en una UART
 *  					 transparente: el driver envia cadenas hacia el celular
 *  					 y acumula los bytes recibidos hasta completar un comando
 *  					 terminado en '\r' o '\n', sin bloquear el lazo principal.
 *  					 El manejador de la UART se inyecta por parametro, por lo
 *  					 que el driver no depende del periferico ni de la placa.
 ******************************************************************************************************/

#ifndef API_INC_API_BLUETOOTH_H_
#define API_INC_API_BLUETOOTH_H_

/* Includes *******************************************************************************/
#include "stm32f4xx_hal.h"	/* Para poder usar UART_HandleTypeDef y HAL_UART_* */
#include <stdint.h>			/* Para poder usar uint8_t */
#include "API_delay.h"		/* Para poder usar el tipo bool_t */

/* Exported defines ***********************************************************************/
#define BT_CMD_MAX_LEN	32U		/* Longitud maxima de un comando recibido (incluye '\0') */

/* Exported functions prototypes **********************************************************/
void btInit(UART_HandleTypeDef * huart);
bool_t btSend(const char * texto);
void btUpdate(void);
bool_t btReadCommand(char * comando, uint8_t maxLen);

#endif /* API_INC_API_BLUETOOTH_H_ */
