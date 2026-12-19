# Activar las conexiones del negocio

Los precios, costos, cantidades y la tarifa global de Correo Argentino se cargan desde el panel privado. Los productos sin precio o stock disponible no se pueden comprar. Para confirmar un pago también debe estar cargado el costo.

## Mercado Pago

Está preparado Checkout Pro en pesos argentinos y la confirmación del pago por webhook firmado. Todavía no está conectado. Se necesitan las credenciales de producción `MP_ACCESS_TOKEN` y `MP_WEBHOOK_SECRET` de la aplicación del negocio. El webhook es `https://paola-aromas.bonnyvine128.chatgpt.site/api/payments/webhook`; seleccionar eventos de pagos. El sitio debe permitir el acceso externo antes de probar cobros reales.

No enviar estas claves por el chat ni agregarlas al repositorio. Deben cargarse como variables privadas del servidor de Sites. Se pueden preparar en un archivo local ignorado `.env.local` para transferirlas mediante el canal seguro de configuración. Después de conectarlas hay que verificar un pago real y su notificación antes de habilitar ventas al público.

Mientras tanto, pueden guardar las instrucciones de transferencia desde Configuración y confirmar manualmente el pago en Pedidos. El stock se descuenta una sola vez al pasar a Pagado. Una cancelación de un pedido pagado permite reponer sus unidades; el reintegro de dinero se gestiona por separado.

## WhatsApp y correo

El botón de contacto usa el número +543813874832. Las alertas automáticas de stock por WhatsApp requieren WhatsApp Business Platform y una plantilla autorizada. Tener WhatsApp personal no activa esa integración. Las confirmaciones por correo y el informe mensual requieren conectar un servicio de envío; todavía no se envían automáticamente.

## Acceso

Mi espacio permite crear perfiles de clientes con la identidad de ChatGPT que soporta Sites. El acceso directo con Google está pendiente. El panel privado autoriza administradores y empleados en el servidor según sus permisos. El correo de Paola se debe completar en Perfiles.

La publicación mantiene el acceso privado del propietario. Para abrir la tienda a clientes hay que cambiar la audiencia del sitio y completar precios, stock, costos e instrucciones de cobro.
