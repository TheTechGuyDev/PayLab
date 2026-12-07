// GET ?reference=... Called by the app after the checkout closes. Credits the wallet if PayLab confirms.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { cors, json, syncPayment } from '../_shared/paylab.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const reference = new URL(req.url).searchParams.get('reference') ?? '';

  // Users can only check their own payments (RLS on paylab_payments).
  const userClient = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  });
  const { data: row } = await userClient.from('paylab_payments').select('reference').eq('reference', reference).maybeSingle();
  if (!row) return json({ error: 'Payment not found' }, 404);

  try {
    return json(await syncPayment(reference));
  } catch (e) {
    return json({ error: (e as Error).message }, 502);
  }
});
