# Pedidos y administración

La tienda pública permite enviar el carrito con una cuenta de Google. La solicitud guarda una instantánea de productos y cantidades, correo de la cuenta, retiro o envío, localidad/código postal y comentario. No cobra ni reserva stock. Los nombres se verifican contra el catálogo en Supabase; no se aceptan precios ni estados impuestos por el cliente.

Desde el ícono de cuenta, «Mis pedidos» muestra estado y total cuando fue aprobado. «Administrar pedidos» aparece solo en cuentas administrativas. Panel: https://tienda-aromas.hernanci32.workers.dev/administracion/

Castelli autorizó la cuenta usada para comprobar Google como propietario administrador. Puede revisar pedidos y agregar administradores por correo. El nuevo administrador debe iniciar sesión en la tienda con Google antes. Para dar acceso, ingresar el correo exacto y marcar la confirmación de permisos. Los administradores adicionales revisan pedidos; solo el propietario gestiona accesos. Puede retirar el acceso de administradores adicionales; la función no permite quitar al propietario.

Revisión: En revisión, Aprobado o Cancelado. Aprobar requiere importe de productos y envío en ARS (0 si no corresponde envío). El cliente ve la respuesta. La aprobación no cobra: Mercado Pago sigue pendiente. Las solicitudes aprobadas/canceladas no se reabren con esta versión del panel.

Seguridad: RLS y operaciones mediante funciones SQL con comprobación de identidad/rol. No se pueden modificar tablas desde el cliente, autopromover cuentas ni consultar pedidos ajenos. No hay secretos administrativos en el navegador.

Prueba pública enviada y cancelada: «PRUEBA DE DESARROLLO · No preparar ni cobrar». Se conserva como evidencia; no es un pedido comercial.

Pendientes: cargar precios y stock reales, dirección final/contacto para entrega, notificaciones, historial detallado y paginación (cliente últimos 30; panel últimos 100), límite de solicitudes, Mercado Pago, conciliación/webhooks y confirmación de pago en servidor. El catálogo SQL inicial conserva nombres actuales; futuras modificaciones deben sincronizar catálogo visible y catálogo de servidor. Migraciones aplicadas 001,002,003; no volver a ejecutarlas completas.

## Productos e Inventario

Acceso: /administracion/inventario/ (desde Pedidos y administradores).

Permite buscar por nombre/marca/SKU, filtrar categoría y disponibilidad, ordenar por nombre/precio/stock/modificación, agregar productos y editar nombre, descripción, marca, tipo, SKU, categoría/subcategoría, precio de venta ARS, costo privado ARS, stock real, umbral y publicación. Precio/costo/stock actuales quedan vacíos hasta que el propietario confirme sus datos; no se inventan.

Los cambios de stock exigen motivo y quedan registrados. El producto tiene versión de modificación para evitar que una edición vieja sobrescriba la de otro administrador. Las unidades reservadas se muestran separadas del stock real. No se puede reducir stock por debajo de lo reservado.

Fotos: rutas existentes o enlaces HTTPS, hasta 8; carga JPG/PNG/WebP/AVIF hasta 5 MB por imagen en Supabase Storage. Solo administradores pueden subir. Las fotografías comerciales son públicas; no cargar datos privados. Quitar una URL de la ficha no borra el archivo de Storage. Limpieza de archivos huérfanos pendiente. La primera foto es la portada; el orden de líneas determina el orden de galería.

Categorías/subcategorías se crean desde el panel (un nivel de subcategorías). Se asignan a productos; catálogo público recibe cambios sin reconstrucción de código. Buscador por nombre/marca/SKU, filtros por categoría/subcategoría y marca/tipo de perfumes, orden por precio/modificación. Renombrar/reordenar categorías, etiquetas y popularidad quedan para otra etapa.

Pedidos: solicitud verifica disponibilidad configurada; no reserva al enviar. Aprobar exige precio/stock reales para todos sus productos y envío confirmado; recalcula subtotal en servidor y reserva unidades con bloqueo transaccional. Cancelar aprobado libera reserva. Historial registra estados a partir de esta migración. Todavía no hay cobro ni salida definitiva de inventario por pago: Mercado Pago pendiente.

Verificación SQL transaccional: costos privados, permisos, productos/categorías, bloqueo de edición antigua, cálculo de precio, reserva de última unidad, liberación, historial. Los productos/precios de prueba se revierten y no quedan publicados.

## Ejemplos a $10.000

Por solicitud de Castelli hay tres ejemplos en cada categoría (15). El panel tiene «Datos de prueba»: conserva esta marca durante pruebas y desmarcala al reemplazar datos por los reales. Catálogo/ficha/carrito muestran la advertencia. Los artículos genéricos de Ambientación/Iluminación y uno de Cuidado personal requieren nombre, descripción y fotos reales. No se cargaron costos ni cantidades ficticias. Los productos originales restantes se conservan.
