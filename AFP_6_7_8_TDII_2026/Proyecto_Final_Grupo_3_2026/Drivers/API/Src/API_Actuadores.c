/******************************************************************************************************
 * API_Actuadores.c
 *
 *  Created on : Dec 14, 2026
 *  Author     : Plaate Ivan - Grupo 3 TDII 2026
 *****************************************************************************************************/

/* Includes ************************************************************************/
#include "API_Actuadores.h"
#include "stm32f4xx_hal.h"

/*Declaration of variables ********************************************************/
static gpioPin_t pinSirena;		/* Pin de salida que acciona el rele de la sirena */
static gpioPin_t pinVentilador;	/* Pin de salida que acciona el rele del extractor */

/* Private functions ***************************************************************/
/**
  * @brief Escribe el nivel activo/inactivo sobre un pin de actuador.
  * @param pin: pin del actuador
  * @param activar: true = energizar el rele, false = liberarlo
  * @retval None
  */
static void actuadorEscribir(gpioPin_t pin, bool_t activar)
{
	GPIO_PinState nivel = activar ? ACTUADOR_NIVEL_ACTIVO
								  : (ACTUADOR_NIVEL_ACTIVO == GPIO_PIN_SET ? GPIO_PIN_RESET : GPIO_PIN_SET);
	HAL_GPIO_WritePin(pin.port, pin.pin, nivel);
}

/*** Function definition ***********************************************************/
/**
  * @brief Inicializa el driver de actuadores registrando los pines de los reles
  *        y dejandolos desactivados (sirena y extractor apagados).
  * @param sirena: pin que acciona el rele de la sirena (definir CubeMX, ej. RELE_SIRENA)
  * @param ventilador: pin que acciona el rele del extractor (ej. RELE_VENT)
  * @retval None
  */
void actuadoresInit(gpioPin_t sirena, gpioPin_t ventilador)
{
	pinSirena = sirena;
	pinVentilador = ventilador;
	sirenaOff();
	ventiladorOff();
}

/**
  * @brief Energiza el rele de la sirena (buzzer).
  * @retval None
  */
void sirenaOn(void)
{
	actuadorEscribir(pinSirena, true);
}

/**
  * @brief Libera el rele de la sirena (buzzer apagado).
  * @retval None
  */
void sirenaOff(void)
{
	actuadorEscribir(pinSirena, false);
}

/**
  * @brief Energiza el rele del ventilador/extractor.
  * @retval None
  */
void ventiladorOn(void)
{
	actuadorEscribir(pinVentilador, true);
}

/**
  * @brief Libera el rele del ventilador/extractor.
  * @retval None
  */
void ventiladorOff(void)
{
	actuadorEscribir(pinVentilador, false);
}
