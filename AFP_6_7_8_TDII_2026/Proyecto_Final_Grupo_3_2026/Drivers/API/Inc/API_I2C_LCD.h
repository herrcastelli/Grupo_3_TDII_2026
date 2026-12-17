/*******************************************************************************************************
 * API_I2C_LCD.h
 *
 *  Created on         : Dec 14, 2026
 *  Author             : Plaate Ivan - Grupo 3 TDII 2026
 *  Function of driver : Driver portable para el display LCD 16x2 (HD44780)
 *  					 conectado mediante el expansor PCF8574 por el bus I2C.
 *  					 Implementa el modo de 4 bits del controlador y expone las
 *  					 funciones tipicas: inicializar, limpiar, posicionar el
 *  					 cursor, imprimir texto y controlar la luz de fondo.
 *  					 El manejador I2C y la direccion del esclavo se inyectan
 *  					 por parametro, por lo que el driver no depende del
 *  					 periferico ni de la direccion concreta del adaptador.
 ******************************************************************************************************/

#ifndef API_INC_API_I2C_LCD_H_
#define API_INC_API_I2C_LCD_H_

/* Includes *******************************************************************************/
#include "stm32f4xx_hal.h"	/* Para poder usar I2C_HandleTypeDef y HAL_I2C_* */
#include <stdint.h>			/* Para poder usar uint8_t */
#include "API_delay.h"		/* Para poder usar el tipo bool_t */

/* Exported defines ***********************************************************************/
#define LCD_ADDR_PCF8574	0x27U	/* Direccion I2C tipica del adaptador (0x20..0x27 segun jumpers A0-A2) */

/* Exported functions prototypes **********************************************************/
bool_t lcdInit(I2C_HandleTypeDef * hi2c, uint8_t direccion);
void lcdClear(void);
void lcdSetCursor(uint8_t columna, uint8_t fila);
void lcdPrint(const char * texto);
void lcdBacklight(bool_t encendida);

#endif /* API_INC_API_I2C_LCD_H_ */
