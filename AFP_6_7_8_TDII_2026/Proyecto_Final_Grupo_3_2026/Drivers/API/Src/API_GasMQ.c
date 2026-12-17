/******************************************************************************************************
 * API_GasMQ.c
 *
 *  Created on : Dec 14, 2026
 *  Author     : Plaate Ivan - Grupo 3 TDII 2026
 *****************************************************************************************************/

/* Includes ************************************************************************/
#include "API_GasMQ.h"

/*Defines *************************************************************************/
#define ADC_FULL_SCALE	4095U	/* Resolucion 12 bits del ADC del STM32F4 */
#define ADC_TIMEOUT_MS	10U		/* Timeout de la conversion por polling [ms] */

/*Declaration of variables ********************************************************/
static ADC_HandleTypeDef * gasAdc;	/* Manejador del ADC inyectado en la init */
static uint32_t gasCanal;			/* Canal del ADC donde esta conectado el sensor */

/*** Function definition ***********************************************************/
/**
  * @brief Inicializa el driver del sensor de gas registrando el manejador y el
  *        canal del ADC a utilizar. No realiza conversiones.
  * @param hadc: puntero al manejador del ADC (ej. &hadc1)
  * @param canal: canal del ADC (ej. ADC_CHANNEL_0 para PA0)
  * @retval None
  */
void gasMQInit(ADC_HandleTypeDef * hadc, uint32_t canal)
{
	gasAdc = hadc;
	gasCanal = canal;
}

/**
  * @brief Realiza una unica conversion del ADC y devuelve el valor crudo.
  *        La conversion por polling con timeout corto resulta no bloqueante
  *        a los fines practicos (tarda microsegundos en completarse).
  * @retval valor crudo de la conversion (0..4095) o 0xFFFF si hubo error
  */
uint16_t gasMQReadRaw(void)
{
	ADC_ChannelConfTypeDef sConfig = {0};
	uint16_t valor = 0xFFFF;

	sConfig.Channel = gasCanal;
	sConfig.Rank = 1;
	sConfig.SamplingTime = ADC_SAMPLETIME_84CYCLES;	/* Tiempo largo: mejor para la alta impedancia del sensor */
	if (HAL_ADC_ConfigChannel(gasAdc, &sConfig) != HAL_OK)
		return valor;

	if (HAL_ADC_Start(gasAdc) != HAL_OK)
		return valor;

	if (HAL_ADC_PollForConversion(gasAdc, ADC_TIMEOUT_MS) == HAL_OK)
		valor = (uint16_t)HAL_ADC_GetValue(gasAdc);

	HAL_ADC_Stop(gasAdc);
	return valor;
}

/**
  * @brief Devuelve el promedio de N lecturas crudas del sensor.
  *        Filtra el ruido electrico tipico de la salida analogica del MQ.
  * @param muestras: cantidad de lecturas a promediar (recomendado 8-16)
  * @retval promedio de las lecturas (0..4095)
  */
uint16_t gasMQReadAvg(uint8_t muestras)
{
	uint32_t acumulado = 0;
	uint8_t validas = 0;

	for (uint8_t i = 0; i < muestras; i++)
	{
		uint16_t lectura = gasMQReadRaw();
		if (lectura <= ADC_FULL_SCALE)		/* Descarta lecturas con error */
		{
			acumulado += lectura;
			validas++;
		}
	}
	if (validas == 0)
		return 0;
	return (uint16_t)(acumulado / validas);
}

/**
  * @brief Informa si la lectura filtrada del sensor supera el umbral de alarma.
  * @param umbral: valor ADC (0..4095) a partir del cual se considera deteccion.
  *        Se calibra experimentalmente segun el divisor resistivo empleado.
  * @retval bool_t: true si el nivel de gas supera el umbral
  */
bool_t gasMQAlerta(uint16_t umbral)
{
	return (gasMQReadAvg(16) > umbral);
}
