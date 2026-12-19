export async function validSignature(id, requestId, header, secret) {
  if (!/^\d+$/.test(id ?? '') || !requestId || !header || !secret) return false;
  const parts = header.split(',').map(x => x.trim().split('='));
  const timestamps = parts.filter(([k]) => k === 'ts');
  const signatures = parts.filter(([k]) => k === 'v1');
  if (timestamps.length !== 1 || !/^\d+$/.test(timestamps[0][1])) return false;
  const manifest = `id:${id};request-id:${requestId};ts:${timestamps[0][1]};`;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), {name:'HMAC',hash:'SHA-256'}, false, ['verify']);
  for (const [, signature] of signatures) {
    if (!/^[a-fA-F0-9]{64}$/.test(signature ?? '')) continue;
    const bytes = Uint8Array.from(signature.match(/../g), x => parseInt(x,16));
    if (await crypto.subtle.verify('HMAC', key, bytes, new TextEncoder().encode(manifest))) return true;
  }
  return false;
}

export function approvedPayment(payment, id, collector, liveMode) {
  return String(payment.id) === id && payment.status === 'approved' &&
    payment.currency_id === 'ARS' && payment.live_mode === liveMode &&
    String(payment.collector_id) === String(collector) &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(payment.external_reference ?? '') &&
    Number.isFinite(payment.transaction_amount) && payment.transaction_amount > 0 &&
    (payment.transaction_amount_refunded ?? 0) === 0;
}
