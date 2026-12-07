# paylab_flutter

Opens the PayLab checkout inside your Flutter app (Android, iOS and web) and tells you when the customer is done.

The secret key stays on your backend. The flow:

1. The app asks **your backend** to start a payment. The backend calls `POST /v1/payments` with the secret key and a `callback_url`, and returns `checkout_url`.
2. The app calls `PayLabCheckout.open(...)`.
3. The app asks your backend to verify the reference (`GET /v1/payments/verify/:reference`). Only give value when it says `succeeded`. Webhooks also tell your backend, even if the app is closed.

```dart
final result = await PayLabCheckout.open(
  context,
  checkoutUrl: checkoutUrl,              // from your backend
  callbackUrl: 'https://nova.app/paylab/done', // same callback_url the backend used
);
if (result != null && result.completed) {
  // ask your backend to verify result.reference
}
```

On Android, add internet permission (already present in most apps). On iOS no setup is needed.

A full Supabase backend for this flow is in [`examples/nova-supabase`](../../../examples/nova-supabase).
