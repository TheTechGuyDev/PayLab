// Shared helpers for the PayLab Edge Functions. Secrets come from `supabase secrets set`.
import { createClient } from 'npm:@supabase/supabase-js@2';

export const PAYLAB_API = (Deno.env.get('PAYLAB_API_URL') ?? 'https://paylab-api.fly.dev').replace(/\/$/, '');
const SECRET_KEY = Deno.env.get('PAYLAB_SECRET_KEY') ?? '';

export const admin = () => createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

export const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

/** Call the PayLab API with the secret key. Throws with PayLab's message on errors. */
export async function paylab<T = Record<string, unknown>>(method: string, path: string, body?: unknown, idempotencyKey?: string): Promise<T> {
  const res = await fetch(`${PAYLAB_API}/v1${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${SECRET_KEY}`,
      'Content-Type': 'application/json',
      ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.message ?? `PayLab returned ${res.status}`);
  return data as T;
}

/** Confirm with PayLab, then credit the wallet once. Safe to call from both the app and the webhook. */
export async function syncPayment(reference: string) {
  const p = await paylab<{ status: string; amount: number; amount_received: number | null }>('GET', `/payments/verify/${encodeURIComponent(reference)}`);
  const db = admin();
  const paid = ['succeeded', 'partially_refunded', 'refunded'].includes(p.status) && (p.amount_received ?? 0) >= p.amount;
  if (paid) {
    await db.rpc('paylab_mark_paid', { p_reference: reference, p_received: p.amount_received });
  } else {
    await db.from('paylab_payments').update({ status: p.status }).eq('reference', reference).is('credited_at', null);
  }
  return { status: p.status, paid };
}

/** HMAC-SHA256 of `${timestamp}.${body}`, compared in constant time. */
export async function verifySignature(body: string, timestamp: string | null, signature: string | null, secret: string) {
  if (!timestamp || !signature || !/^\d+$/.test(timestamp)) return false;
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${timestamp}.${body}`)));
  const expected = Array.from(mac, (b) => b.toString(16).padStart(2, '0')).join('');
  if (expected.length !== signature.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ signature.charCodeAt(i);
  return diff === 0;
}
