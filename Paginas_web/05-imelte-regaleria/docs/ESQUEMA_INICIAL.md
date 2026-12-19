# Esquema actual

Aplicados: catalog_products, orders, store_admins. Migraciones en supabase/001_orders.sql, 002_order_contact.sql, 003_admin_management.sql. No ejecutar otra vez sin adaptar migración incremental.

RLS: catálogo activo público; cliente ve sus pedidos; administrador ve pedidos; roles solo visibles para el titular y listado mediante función del propietario. Sin grants INSERT/UPDATE directos para cliente. Funciones SECURITY DEFINER con search_path vacío e identidad/rol comprobados. No se expone clave secret/service-role.

Solicitud inmutable de productos/cantidades verificados, entrega/comentario y correo obtenido desde Auth. Estados pendientes/en_revision/aprobado/cancelado. Revisión de aprobado requiere importes ARS. Aprobación no reserva stock ni habilita pago en línea todavía. Idempotencia por user_id y request_key.

Futuro: precios y costos privados separados, inventario/reservas, historial de estados, pago con eventos idempotentes/webhooks, promoción, categorías configurables y medios remotos. No inferir capacidades futuras de las tablas mínimas actuales.

Inventario aplicado: migraciones 004_inventory.sql, 005_product_storage.sql, 006_stock_orders.sql. Categorías/subcategorías, catálogo ampliado, costos separados con RLS, movimientos administrativos, fotos públicas en bucket product-images (solo uploads de admin), reservas transaccionales e historial de pedidos. Precio/costo/stock iniciales null; reservado 0. No publicar costos desde catalog_products: están en product_costs. Aprobación recalcula subtotal y reserva; cancelación libera. No representa pago ni salida definitiva. Las pruebas anteriores verify_admin.sql ya no cubren el contrato de aprobación nuevo; usar verify_inventory.sql para esta etapa.
