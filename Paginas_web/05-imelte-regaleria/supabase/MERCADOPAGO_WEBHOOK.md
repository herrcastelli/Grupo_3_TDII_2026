# Webhook de Mercado Pago

Estado: función desplegada en Supabase y migración 010 aplicada. Pruebas locales de firma/validación y SQL de permisos, importe, idempotencia y stock pasaron. Verify JWT desactivado y guardado con autorización explícita de Castelli. POST público devuelve 503 configuration_missing: falta al menos una variable requerida. Secrets aún no inspeccionadas ni modificadas. No hay cobros habilitados.

## Instalación en el proyecto existente

1. Aplicar `010_mercadopago.sql` en el editor SQL de Supabase. No repetir migraciones anteriores.
2. Guardar en Edge Functions > Secrets, sin compartir valores en el chat:
   - `MERCADOPAGO_ACCESS_TOKEN`: token del vendedor del entorno elegido.
   - `MERCADOPAGO_PUBLIC_KEY`: clave pública de Checkout; se comprueba su configuración, no se utiliza para validar firmas.
   - `MERCADOPAGO_WEBHOOK_SECRET`: clave de firma de la aplicación, obtenida en Webhooks de Mercado Pago. Obligatoria.
   - `MERCADOPAGO_MODE`: `test` inicialmente. `production` solamente al habilitar ventas reales.
   - `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY`: variables de servidor suministradas por Supabase.
3. Desde `outputs/tienda`, con CLI autenticada:

```powershell
supabase functions deploy mercadopago-webhook --project-ref cnaptdlavdnhfjwqedfv --no-verify-jwt
```

4. Registrar en Mercado Pago el evento **Pagos** y esta URL:

```text
https://cnaptdlavdnhfjwqedfv.supabase.co/functions/v1/mercadopago-webhook
```

Se desactiva JWT únicamente para este webhook porque Mercado Pago no envía un JWT de Supabase; cada solicitud debe pasar HMAC antes de consultar el proveedor.

## Contrato con el Checkout pendiente

La preferencia debe crearse desde el servidor para un pedido aprobado, con `external_reference` igual al UUID del pedido, moneda ARS e importe exactamente subtotal + envío de la base. El navegador no fija esos valores. La creación de preferencias y botón de pago todavía no están implementados por este cambio.

Se consulta `/v1/payments/{id}` y `/users/me` con el token privado; se verifica ID, estado approved, vendedor, entorno, moneda, referencia y ausencia de reintegro. Una RPC exclusiva de service_role compara el importe y bloquea el pedido/productos. Registra `payment_status=pagado`, descuenta stock reservado una sola vez y deja historial. `status=aprobado` sigue representando revisión administrativa. La restricción SQL impide cancelar directamente un pedido pagado: devolución requiere un flujo separado.

Notificaciones inválidas reciben 401; problemas del proveedor/base reciben 502/503 para permitir reintentos. Eventos sin aprobación no marcan pedidos pagados. Duplicados son idempotentes, incluso si se repiten tiempo después: no se impone caducidad de firma que rompa reintentos del proveedor.

Pendiente: pruebas de integración SQL en Supabase, notificación real de prueba, preferencias de pago y tratamiento de reintegros/contracargos. El webhook no ejecuta cobros ni reintegros. Una notificación posterior de reintegro no deshace automáticamente una aprobación anterior.

Referencia: [Webhooks oficiales de Mercado Pago](https://www.mercadopago.com.ar/developers/es/docs/links-and-debts/additional-content/your-integrations/notifications/webhooks?scope=prod).


