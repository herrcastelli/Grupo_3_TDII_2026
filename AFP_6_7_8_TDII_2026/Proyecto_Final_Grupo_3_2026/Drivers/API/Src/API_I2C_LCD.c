/******************************************************************************************************
 * API_I2C_LCD.c
 *
 *  Created on : Dec 14, 2026
 *  Author     : Plaate Ivan - Grupo 3 TDII 2026
 *****************************************************************************************************/

/* Includes ************************************************************************/
#include "API_I2C_LCD.h"

/*Defines *************************************************************************/
/* Mapa de bits del expansor PCF8574 (conexionado tipico del adaptador I2C):
 *   P0=RS  P1=RW  P2=EN  P3=Backlight  P4..P7 = D4..D7 del LCD */
#define LCD_RS			0x01U
#define LCD_EN			0x04U
#define LCD_BL			0x08U

/* Comandos del HD44780 */
#define LCD_CMD_CLEAR	0x01U
#define LCD_CMD_HOME	0x02U
#define LCD_CMD_ENTRY	0x06U		/* Cursor se mueve a la derecha */
#define LCD_CMD_DISP_ON	0x0CU		/* Display ON, sin cursor ni blink */
#define LCD_CMD_4BIT_2L	0x28U		/* Bus de 4 bits, 2 lineas, fuente 5x8 */
#define LCD_DDRAM		0x80U		/* Bit de comando para fijar direccion DDRAM */

#define I2C_TIMEOUT_MS	10U

/*Declaration of variables ********************************************************/
static I2C_HandleTypeDef * lcdI2c;	/* Manejador del bus I2C inyectado en la init */
static uint8_t lcdAddress;			/* Direccion de 7 bits del PCF8574 */
static uint8_t lcdBacklightState;	/* Estado actual de la luz de fondo (0x08=ON) */

/* Private functions ***************************************************************/
/**
  * @brief Envia un byte completo al expansor por el bus I2C.
  * @param dato: byte a escribir en las salidas del PCF8574
  * @retval None
  */
static void pcf8574Write(uint8_t dato)
{
	HAL_I2C_Master_Transmit(lcdI2c, (uint16_t)(lcdAddress << 1), &dato, 1, I2C_TIMEOUT_MS);
}

/**
  * @brief Pulsa la linea EN (enable) del LCD con el dato presente en el bus.
  *        El HD44780 toma el nibble en el flanco descendente de EN.
  * @param dato: byte con nibble de datos (P4-P7) + lineas de control (RS/BL)
  * @retval None
  */
static void lcdEnablePulse(uint8_t dato)
{
	pcf8574Write(dato | lcdBacklightState | LCD_EN);	/* EN=1 */
	HAL_Delay(1);
	pcf8574Write(dato | lcdBacklightState);			/* EN=0: el LCD toma el dato */
	HAL_Delay(1);
}

/**
  * @brief Envia un nibble (4 bits) al LCD por el expansor.
  * @param nibble: valor a enviar en P4-P7 (ya alineado en la parte alta del byte)
  * @param rs: nivel de la linea RS (0=comando, LCD_RS=dato)
  * @retval None
  */
static void lcdSendNibble(uint8_t nibble, uint8_t rs)
{
	lcdEnablePulse((nibble & 0xF0U) | rs);
}

/**
  * @brief Envia un byte al LCD en modo 4 bits (dos nibbles, alto primero).
  * @param dato: byte a enviar
  * @param rs: nivel de RS (0=comando, LCD_RS=dato/caracter)
  * @retval None
  */
static void lcdSendByte(uint8_t dato, uint8_t rs)
{
	lcdSendNibble(dato, rs);			/* Nibble alto */
	lcdSendNibble(dato << 4, rs);		/* Nibble bajo */
}

/*** Function definition ***********************************************************/
/**
  * @brief Inicializa el LCD en modo 4 bits siguiendo la secuencia del HD44780.
  *        Debe llamarse una vez luego de inicializado el periferico I2C.
  * @param hi2c: puntero al manejador del I2C (ej. &hi2c1)
  * @param direccion: direccion de 7 bits del PCF8574 (tipica: LCD_ADDR_PCF8574)
  * @retval bool_t: true si el esclavo respondio en el bus, false si no se encontro
  */
bool_t lcdInit(I2C_HandleTypeDef * hi2c, uint8_t direccion)
{
	lcdI2c = hi2c;
	lcdAddress = direccion;
	lcdBacklightState = LCD_BL;				/* Luz de fondo encendida por defecto */

	if (HAL_I2C_IsDeviceReady(lcdI2c, (uint16_t)(lcdAddress << 1), 2, I2C_TIMEOUT_MS) != HAL_OK)
		return false;

	HAL_Delay(50);							/* Esperar el arranque interno del LCD (>40 ms) */
	lcdSendNibble(0x30U, 0); HAL_Delay(5);	/* Inicio: 3 veces 0x30 como indica el datasheet */
	lcdSendNibble(0x30U, 0); HAL_Delay(1);
	lcdSendNibble(0x30U, 0); HAL_Delay(1);
	lcdSendNibble(0x20U, 0); HAL_Delay(1);	/* Pasa a modo 4 bits */

	lcdSendByte(LCD_CMD_4BIT_2L, 0);		/* 4 bits, 2 lineas, 5x8 */
	lcdSendByte(LCD_CMD_DISP_ON, 0);		/* Display ON, sin cursor */
	lcdSendByte(LCD_CMD_ENTRY, 0);			/* Cursor avanza a la derecha */
	lcdClear();
	return true;
}

/**
  * @brief Limpia el display y vuelve el cursor al origen (0,0).
  * @retval None
  */
void lcdClear(void)
{
	lcdSendByte(LCD_CMD_CLEAR, 0);
	HAL_Delay(2);							/* El comando CLEAR tarda hasta 1.64 ms */
}

/**
  * @brief Posiciona el cursor en una columna y fila del display.
  * @param columna: 0..15
  * @param fila: 0 = primera linea (DDRAM 0x00), 1 = segunda linea (DDRAM 0x40)
  * @retval None
  */
void lcdSetCursor(uint8_t columna, uint8_t fila)
{
	uint8_t dir = (fila == 0) ? (uint8_t)(0x00U + columna)
							  : (uint8_t)(0x40U + columna);
	lcdSendByte(LCD_DDRAM | dir, 0);
}

/**
  * @brief Imprime una cadena de texto desde la posicion actual del cursor.
  * @param texto: cadena terminada en '\0'
  * @retval None
  */
void lcdPrint(const char * texto)
{
	while (*texto)
		lcdSendByte((uint8_t)*texto++, LCD_RS);
}

/**
  * @brief Enciende o apaga la luz de fondo del display.
  * @param encendida: true = backlight ON, false = OFF
  * @retval None
  */
void lcdBacklight(bool_t encendida)
{
	lcdBacklightState = encendida ? LCD_BL : 0;
	pcf8574Write(lcdBacklightState);	/* Refresca la salida con el nuevo nivel de BL */
}
