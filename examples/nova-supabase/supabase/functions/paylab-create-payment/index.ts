// POST { amount_naira } with the user's Supabase session. Returns { reference, checkout_url, bank_transfer }.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { admin, cors, json, paylab } from '../_shared/paylab.ts';

const CALLBACK_URL = Deno.env.get('PAYLAB_CALLBACK_URL') ?? 'https://nova.app/paylab/done';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Use POST' }, 405);

  const userClient = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  });
  const { data: { user } } = await userClient.auth.getUser();
  if (!user?.email) return json({ error: 'Sign in first' }, 401);

  const { amount_naira } = await req.json().catch(() => ({}));
  const naira = Number(amount_naira);
  if (!Number.isFinite(naira) || naira < 100 || naira > 5_000_000) return json({ error: 'Amount must be between NGN 100 and NGN 5,000,000' }, 400);
  const amount = Math.round(naira * 100);

  const reference = `nova_${crypto.randomUUID().replaceAll('-', '').slice(0, 20)}`;
  const { error } = await admin().from('paylab_payments').insert({ reference, user_id: user.id, amount });
  if (error) return json({ error: 'Could not save the payment' }, 500);

  try {
    const p = await paylab<{ checkout_url: string; bank_transfer: unknown }>('POST', '/payments', {
      amount, email: user.email, reference, callback_url: CALLBACK_URL, metadata: { user_id: user.id, purpose: 'wallet_topup' },
    }, reference);
    return json({ reference, checkout_url: p.checkout_url, bank_transfer: p.bank_transfer });
  } catch (e) {
    return json({ error: (e as Error).message }, 502);
  }
});
