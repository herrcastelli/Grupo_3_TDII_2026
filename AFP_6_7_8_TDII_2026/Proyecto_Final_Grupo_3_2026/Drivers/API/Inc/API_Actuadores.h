/*******************************************************************************************************
 * API_Actuadores.h
 *
 *  Created on         : Dec 14, 2026
 *  Author             : Plaate Ivan - Grupo 3 TDII 2026
 *  Function of driver : Driver portable para el manejo de los actuadores de
 *  					 potencia del sistema de alarma (modulo de reles HL-52):
 *  					 la sirena (buzzer) y el ventilador/extractor. Encapsula
 *  					 el nivel activo del rele de forma que la aplicacion no
 *  					 dependa de si el modulo dispara en alto o en bajo.
 *  					 Los pines se inyectan en la inicializacion mediante
 *  					 gpioPin_t, por lo que el driver es reutilizable en
 *  					 cualquier puerto, pin y placa.
 ******************************************************************************************************/

#ifndef API_INC_API_ACTUADORES_H_
#define API_INC_API_ACTUADORES_H_

/* Includes *******************************************************************************/
#include "API_GPIO.h"		/* Para poder usar el tipo gpioPin_t */
#include "API_delay.h"		/* Para poder usar el tipo bool_t */

/* Exported defines ***********************************************************************/
/* Nivel logico que energiza el rele. Los modulos HL-52 tipicamente disparan
 * con la entrada en BAJO (activo-bajo). Si el modulo resulta activo-alto,
 * cambiar esta definicion a GPIO_PIN_SET sin tocar la logica del driver. */
#define ACTUADOR_NIVEL_ACTIVO	GPIO_PIN_RESET

/* Exported functions prototypes **********************************************************/
void actuadoresInit(gpioPin_t sirena, gpioPin_t ventilador);
void sirenaOn(void);
void sirenaOff(void);
void ventiladorOn(void);
void ventiladorOff(void);

#endif /* API_INC_API_ACTUADORES_H_ */
