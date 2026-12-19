import { validSignature, approvedPayment } from './validation.js';

const reply = (status: number, result: string) => new Response(JSON.stringify({result}), {
  status, headers: {'Content-Type':'application/json', 'Cache-Control':'no-store'},
});

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return reply(405, 'method_not_allowed');
  const token = Deno.env.get('MERCADOPAGO_ACCESS_TOKEN');
  // Public Key belongs to Checkout; it is not a webhook signing secret.
  const publicKey = Deno.env.get('MERCADOPAGO_PUBLIC_KEY');
  const secret = Deno.env.get('MERCADOPAGO_WEBHOOK_SECRET');
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const mode = Deno.env.get('MERCADOPAGO_MODE') ?? 'test';
  if (!token || !publicKey || !secret || !supabaseUrl || !serviceKey || !['test','production'].includes(mode)) {
    return reply(503, 'configuration_missing');
  }
  try {
    const url = new URL(req.url);
    const ids = url.searchParams.getAll('data.id');
    if (ids.length !== 1 || !await validSignature(ids[0], req.headers.get('x-request-id'), req.headers.get('x-signature'), secret)) {
      return reply(401, 'invalid_signature');
    }
    if (Number(req.headers.get('content-length') ?? 0) > 16384) return reply(413, 'body_too_large');
    const text = await req.text();
    if (text.length > 16384) return reply(413, 'body_too_large');
    let event;
    try { event = JSON.parse(text); } catch { return reply(400, 'invalid_json'); }
    if (event.type !== 'payment') return reply(200, 'ignored_event');
    if (String(event.data?.id) !== ids[0]) return reply(400, 'inconsistent_payment_id');
    const headers = {Authorization: `Bearer ${token}`};
    const [paymentResponse, accountResponse] = await Promise.all([
      fetch(`https://api.mercadopago.com/v1/payments/${ids[0]}`, {headers, signal:AbortSignal.timeout(10000)}),
      fetch('https://api.mercadopago.com/users/me', {headers, signal:AbortSignal.timeout(10000)}),
    ]);
    if (!paymentResponse.ok || !accountResponse.ok) return reply(502, 'provider_unavailable');
    const payment = await paymentResponse.json();
    const account = await accountResponse.json();
    if (!account.id) return reply(502, 'provider_unavailable');
    if (!approvedPayment(payment, ids[0], account.id, mode === 'production')) return reply(200, 'payment_not_eligible');
    const result = await fetch(`${supabaseUrl}/rest/v1/rpc/confirm_mercadopago_payment`, {
      method:'POST', headers: {'Content-Type':'application/json', apikey:serviceKey, Authorization:`Bearer ${serviceKey}`},
      body:JSON.stringify({p_order:payment.external_reference, p_payment:ids[0], p_amount:payment.transaction_amount, p_currency:payment.currency_id}),
      signal:AbortSignal.timeout(10000),
    });
    if (!result.ok) return reply(503, 'confirmation_pending');
    return reply(200, await result.json());
  } catch {
    // Never log credentials, payer information or raw provider responses.
    return reply(503, 'retry_later');
  }
});
