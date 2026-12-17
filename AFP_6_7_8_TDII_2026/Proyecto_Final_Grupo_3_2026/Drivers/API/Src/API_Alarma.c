/******************************************************************************************************
 * API_Alarma.c
 *
 *  Created on : Dec 14, 2026
 *  Author     : Plaate Ivan - Grupo 3 TDII 2026
 *****************************************************************************************************/

/* Includes ************************************************************************/
#include "API_Alarma.h"
#include "string.h"

/*Defines *************************************************************************/
#define WARMUP_MS	15000U	/* Precalentamiento del sensor MQ al iniciar [ms] */

/*Declaration of variables ********************************************************/
static alarmaState_t estado;		/* Estado actual de la MEF */
static delay_t warmupDelay;			/* Retardo no bloqueante del precalentamiento */
static bool_t silenciada;			/* Marca: sirena apagada por comando SILENCE */
static bool_t disparoPorGas;		/* Marca: la alarma actual fue disparada por gas */

/* Private functions ***************************************************************/
/**
  * @brief Carga el texto del mensaje asociado a un cambio de estado/evento.
  * @param out: estructura de salidas donde escribir el mensaje
  * @param texto: cadena a copiar
  * @retval None
  */
static void setMensaje(alarmaOutputs_t * out, const char * texto)
{
	strncpy(out->mensaje, texto, sizeof(out->mensaje) - 1U);
	out->mensaje[sizeof(out->mensaje) - 1U] = '\0';
	out->notificar = true;
}

/**
  * @brief Transicion a estado ALARMA registrando la causa del disparo.
  * @param out: estructura de salidas
  * @param porGas: true si disparo por gas, false si por intrusion
  * @retval None
  */
static void dispararAlarma(alarmaOutputs_t * out, bool_t porGas)
{
	estado = ALARMA_ALARMA;
	silenciada = false;
	disparoPorGas = porGas;
	setMensaje(out, porGas ? "ALARMA: GAS DETECTADO" : "ALARMA: INTRUSO");
}

/*** Function definition ***********************************************************/
/**
  * @brief Inicializa la MEF de la alarma en el estado INICIALIZAR
  *        (precalentamiento del sensor de gas) con salidas desactivadas.
  * @retval None
  */
void alarmaInit(void)
{
	estado = ALARMA_INICIALIZAR;
	silenciada = false;
	disparoPorGas = false;
	delayInit(&warmupDelay, WARMUP_MS);
	delayRead(&warmupDelay);		/* Dispara el arranque del conteo */
}

/**
  * @brief Actualiza la MEF de la alarma. Debe llamarse periodicamente desde el
  *        lazo principal con las entradas ya elaboradas por la aplicacion.
  * @param entradas: eventos y lecturas de la iteracion actual
  * @param salidas: acciones resultantes para reflejar en el hardware
  * @retval None
  */
void alarmaUpdate(const alarmaInputs_t * entradas, alarmaOutputs_t * salidas)
{
	salidas->sirena = false;
	salidas->ventilador = false;
	salidas->notificar = false;

	switch (estado)
	{
	case ALARMA_INICIALIZAR:
		/* Precalentamiento del MQ: el sensor no entrega lecturas confiables
		 * recien encendido, por eso la vigilancia arranca despues del warmup. */
		if (delayRead(&warmupDelay))
		{
			estado = ALARMA_DESARMADO;
			setMensaje(salidas, "SISTEMA LISTO - DESARMADO");
		}
		break;

	case ALARMA_DESARMADO:
		if (entradas->gasDetectado)				/* El gas SIEMPRE dispara la alarma */
			dispararAlarma(salidas, true);
		else if (entradas->boton || entradas->cmdArm)
		{
			estado = ALARMA_ARMADO;
			setMensaje(salidas, "SISTEMA ARMADO");
		}
		break;

	case ALARMA_ARMADO:
		if (entradas->gasDetectado)
			dispararAlarma(salidas, true);
		else if (entradas->intruso)				/* La barrera solo dispara armado */
			dispararAlarma(salidas, false);
		else if (entradas->boton || entradas->cmdDesarm)
		{
			estado = ALARMA_DESARMADO;
			setMensaje(salidas, "SISTEMA DESARMADO");
		}
		break;

	case ALARMA_ALARMA:
		if (entradas->cmdSilence)				/* Apaga la sirena, la alarma sigue */
		{
			silenciada = true;
			setMensaje(salidas, "SIRENA SILENCIADA");
		}
		else if (entradas->boton || entradas->cmdDesarm)
		{
			if (disparoPorGas && entradas->gasDetectado)
				setMensaje(salidas, "NO DESARMA: GAS PRESENTE");	/* Regla de seguridad */
			else
			{
				estado = ALARMA_DESARMADO;
				setMensaje(salidas, "SISTEMA DESARMADO");
			}
		}
		break;

	default:
		alarmaInit();							/* Estado invalido: reinicio seguro */
		break;
	}

	/* Salidas segun el estado resultante: en ALARMA el extractor siempre
	 * enciende (ventila el gas), la sirena suena salvo que se silencie. */
	if (estado == ALARMA_ALARMA)
	{
		salidas->ventilador = true;
		salidas->sirena = !silenciada;
	}
}

/**
  * @brief Devuelve el estado actual de la MEF de la alarma.
  * @retval alarmaState_t: estado actual
  */
alarmaState_t alarmaEstado(void)
{
	return estado;
}
