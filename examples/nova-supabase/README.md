# NOVA + PayLab (Supabase)

Wallet top-ups for a Flutter app on Supabase. The secret key lives only in Edge Function secrets.

```
Flutter app ──► paylab-create-payment ──► PayLab POST /v1/payments
     │                                         │
     └─ PayLabCheckout.open(checkout_url) ◄────┘
     │
     └─► paylab-verify ──► PayLab verify ──► paylab_mark_paid (credits once)
PayLab webhook ──► paylab-webhook ─────────────► same, even if the app was closed
```

## Set up

1. Copy `supabase/` into the NOVA project and run `supabase db push`.
2. Set secrets:
   ```
   supabase secrets set PAYLAB_SECRET_KEY=sk_test_... PAYLAB_WEBHOOK_SECRET=whsec_... PAYLAB_CALLBACK_URL=https://nova.app/paylab/done
   ```
3. Deploy:
   ```
   supabase functions deploy paylab-create-payment
   supabase functions deploy paylab-verify
   supabase functions deploy paylab-webhook --no-verify-jwt
   ```
4. In the PayLab dashboard, Developers, Webhooks, add `https://YOUR-PROJECT.supabase.co/functions/v1/paylab-webhook` and copy its signing secret into step 2.
5. In `paylab_mark_paid`, replace the comment with NOVA's wallet credit.
6. In the app, use [`paylab_flutter`](../../sdks/flutter/paylab_flutter). The example `main.dart` there calls these functions; send the user's session token (`supabase.functions.invoke` does this for you).
