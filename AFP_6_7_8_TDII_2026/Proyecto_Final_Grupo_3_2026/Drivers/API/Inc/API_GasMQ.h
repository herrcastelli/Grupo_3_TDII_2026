/*******************************************************************************************************
 * API_GasMQ.h
 *
 *  Created on         : Dec 14, 2026
 *  Author             : Plaate Ivan - Grupo 3 TDII 2026
 *  Function of driver : Driver portable para el sensor de gas MQ (MQ-9),
 *  					 leido por la salida analogica (AO) a traves del ADC del
 *  					 microcontrolador. Provee lectura cruda, lectura filtrada
 *  					 por promedio y deteccion por umbral configurable.
 *  					 El manejador del ADC y el canal se inyectan por parametro,
 *  					 por lo que el driver no depende del periferico ni del pin
 *  					 usado en la placa.
 *  					 NOTA ELECTRICA: la salida AO del modulo puede llegar a
 *  					 ~5 V. Como el ADC admite maximo 3.3 V, se requiere un
 *  					 divisor resistivo externo en la entrada analogica.
 ******************************************************************************************************/

#ifndef API_INC_API_GASMQ_H_
#define API_INC_API_GASMQ_H_

/* Includes *******************************************************************************/
#include "stm32f4xx_hal.h"	/* Para poder usar ADC_HandleTypeDef y HAL_ADC_* */
#include <stdint.h>			/* Para poder usar uint16_t/uint32_t */
#include "API_delay.h"		/* Para poder usar el tipo bool_t */

/* Exported functions prototypes **********************************************************/
void gasMQInit(ADC_HandleTypeDef * hadc, uint32_t canal);
uint16_t gasMQReadRaw(void);
uint16_t gasMQReadAvg(uint8_t muestras);
bool_t gasMQAlerta(uint16_t umbral);

#endif /* API_INC_API_GASMQ_H_ */
