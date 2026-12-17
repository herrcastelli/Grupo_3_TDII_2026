/*******************************************************************************************************
 * API_Alarma.h
 *
 *  Created on         : Dec 14, 2026
 *  Author             : Plaate Ivan - Grupo 3 TDII 2026
 *  Function of driver : Maquina de estados finitos (MEF) del sistema de alarma
 *  					 ambiental. Es logica pura y portable: las entradas se
 *  					 inyectan mediante la estructura alarmaInputs_t (lecturas
 *  					 ya elaboradas por la aplicacion) y las acciones se exponen
 *  					 en alarmaOutputs_t, por lo que el driver no depende de
 *  					 pines, perifericos ni de la placa utilizada.
 *
 *  					 Reglas de seguridad implementadas:
 *  					  - La alarma por GAS esta siempre habilitada (incluso
 *  					    con el sistema desarmado).
 *  					  - La barrera IR solo dispara alarma si esta ARMADO.
 *  					  - El comando SILENCE apaga la sirena pero el estado
 *  					    ALARMA persiste hasta desarmar.
 *  					  - No se puede desarmar mientras persista el gas.
 ******************************************************************************************************/

#ifndef API_INC_API_ALARMA_H_
#define API_INC_API_ALARMA_H_

/* Includes *******************************************************************************/
#include "API_delay.h"		/* Para poder usar los tipos bool_t y delay_t */
#include <stdint.h>

/* Exported types *************************************************************************/
/* Estados de la MEF de la alarma */
typedef enum
{
	ALARMA_INICIALIZAR,	/* Puesta en marcha: precalentamiento del sensor MQ */
	ALARMA_DESARMADO,	/* Sistema inactivo: solo vigila el gas */
	ALARMA_ARMADO,		/* Sistema armado: vigila gas + barrera IR */
	ALARMA_ALARMA		/* Alarma disparada: sirena + extractor activos */
} alarmaState_t;

/* Entradas de la MEF (eventos y lecturas ya elaborados por la aplicacion) */
typedef struct
{
	bool_t boton;			/* Evento de pulsacion validada del boton fisico */
	bool_t cmdArm;			/* Comando ARM recibido por Bluetooth */
	bool_t cmdDesarm;		/* Comando DESARM recibido por Bluetooth */
	bool_t cmdSilence;		/* Comando SILENCE recibido por Bluetooth */
	bool_t gasDetectado;	/* Nivel de gas sobre el umbral de alarma */
	bool_t intruso;			/* Barrera IR cortada (posible intruso) */
} alarmaInputs_t;

/* Salidas de la MEF (acciones que la aplicacion debe reflejar en el hardware) */
typedef struct
{
	bool_t sirena;			/* true = sirena encendida */
	bool_t ventilador;		/* true = extractor encendido */
	bool_t notificar;		/* true = hubo un evento para notificar por BT/LCD */
	char mensaje[40];		/* Texto del evento o estado a mostrar/notificar */
} alarmaOutputs_t;

/* Exported functions prototypes **********************************************************/
void alarmaInit(void);
void alarmaUpdate(const alarmaInputs_t * entradas, alarmaOutputs_t * salidas);
alarmaState_t alarmaEstado(void);

#endif /* API_INC_API_ALARMA_H_ */
