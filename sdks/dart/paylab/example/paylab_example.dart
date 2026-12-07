// Run against your API: PAYLAB_SECRET_KEY=sk_test_... dart run example/paylab_example.dart
import 'dart:io';

import 'package:paylab/paylab.dart';

Future<void> main() async {
  final paylab = PayLab(
    Platform.environment['PAYLAB_SECRET_KEY'] ?? 'sk_test_replace_me',
    baseUrl: Platform.environment['PAYLAB_API_URL'] ?? 'https://paylab-api.fly.dev',
  );

  final reference = 'dart_${DateTime.now().millisecondsSinceEpoch}';
  final payment = await paylab.payments.create(amount: 500000, email: 'ada@example.com', reference: reference);
  print(
      'Pay ${payment.bankTransfer!.accountNumber} at ${payment.bankTransfer!.bankName}, or open ${payment.checkoutUrl}');

  // In test mode, send the money ourselves.
  await paylab.testing.simulateTransfer(payment.bankTransfer!.accountNumber, 500000, senderName: 'Ada Lovelace');

  final checked = await paylab.payments.verify(reference);
  print('Status: ${checked.status}, fee: ${checked.fee} kobo');
  paylab.close();
}
