/// Dart client for the PayLab payments API.
///
/// ```dart
/// final paylab = PayLab('sk_test_...');
/// final payment = await paylab.payments.create(
///   amount: 2500000, // kobo, so NGN 25,000
///   email: 'ada@example.com',
///   reference: 'order_1042',
/// );
/// print(payment.checkoutUrl);
/// ```
library paylab;

export 'src/client.dart';
export 'src/errors.dart';
export 'src/models.dart';
export 'src/webhooks.dart';
