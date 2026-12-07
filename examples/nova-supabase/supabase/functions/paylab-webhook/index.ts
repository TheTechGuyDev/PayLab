// PayLab webhook. Deploy with --no-verify-jwt: PayLab signs requests itself.
import { json, syncPayment, verifySignature } from '../_shared/paylab.ts';

const WEBHOOK_SECRET = Deno.env.get('PAYLAB_WEBHOOK_SECRET') ?? '';

Deno.serve(async (req) => {
  const body = await req.text();
  const ok = await verifySignature(body, req.headers.get('X-PayLab-Timestamp'), req.headers.get('X-PayLab-Signature'), WEBHOOK_SECRET);
  if (!ok) return json({ error: 'bad signature' }, 401);

  const event = JSON.parse(body) as { type: string; data: { reference?: string } };
  if (event.type.startsWith('payment.') && event.data.reference?.startsWith('nova_')) {
    try {
      await syncPayment(event.data.reference);
    } catch {
      return json({ error: 'retry later' }, 503); // PayLab retries with backoff
    }
  }
  return json({ received: true });
});
