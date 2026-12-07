# paylab (Dart)

Dart client for the [PayLab](https://thetechguydev.github.io/PayLab/) payments API: payments, virtual accounts, payouts, refunds and webhook verification.

Use it on a server: a Dart backend, Dart Frog, Serverpod or a Cloud Function. **Never put a secret key in a Flutter app.** For the app side, use [`paylab_flutter`](../../flutter/paylab_flutter), which only opens the checkout.

```dart
import 'package:paylab/paylab.dart';

final paylab = PayLab('sk_test_...');

// Amounts are kobo: 2500000 is NGN 25,000.
final payment = await paylab.payments.create(
  amount: 2500000,
  email: 'ada@example.com',
  reference: 'order_1042',
  callbackUrl: 'https://yourapp.com/paid',
);
// Send the customer to payment.checkoutUrl, or show payment.bankTransfer yourself.

// Before giving value, always confirm with PayLab:
final checked = await paylab.payments.verify('order_1042');
if (checked.isPaid) { /* ship it */ }
```

## Webhooks

```dart
final hooks = PayLabWebhooks('whsec_...');
final event = hooks.verify(
  rawBody: rawBody, // exactly as received
  timestamp: headers['x-paylab-timestamp'],
  signature: headers['x-paylab-signature'],
);
if (event.type == 'payment.succeeded') { ... }
```

## Test mode

```dart
await paylab.testing.simulateTransfer(payment.bankTransfer!.accountNumber, 2500000);
await paylab.testing.runSettlement();
```

Errors are thrown as `PayLabException` with `code`, `message`, `param` and `requestId`. Network errors and 5xx responses retry automatically with the same idempotency key, so a retry never charges or pays twice.
