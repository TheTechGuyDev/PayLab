import 'dart:convert';

import 'package:crypto/crypto.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:paylab/paylab.dart';
import 'package:test/test.dart';

void main() {
  group('webhooks', () {
    const secret = 'whsec_test';
    const body = '{"id":"evt_1","type":"payment.succeeded","mode":"test","data":{"reference":"order_1"}}';
    final now = DateTime.fromMillisecondsSinceEpoch(1800000000 * 1000);
    String sign(String ts) => Hmac(sha256, utf8.encode(secret)).convert(utf8.encode('$ts.$body')).toString();

    test('accepts a valid signature', () {
      final event = PayLabWebhooks(secret)
          .verify(rawBody: body, timestamp: '1800000000', signature: sign('1800000000'), now: now);
      expect(event.type, 'payment.succeeded');
      expect(event.data['reference'], 'order_1');
    });

    test('rejects a wrong secret, a changed body and an old timestamp', () {
      final hooks = PayLabWebhooks(secret);
      expect(
          () => PayLabWebhooks('whsec_other')
              .verify(rawBody: body, timestamp: '1800000000', signature: sign('1800000000'), now: now),
          throwsA(isA<PayLabException>()));
      expect(() => hooks.verify(rawBody: '$body ', timestamp: '1800000000', signature: sign('1800000000'), now: now),
          throwsA(isA<PayLabException>()));
      expect(() => hooks.verify(rawBody: body, timestamp: '1799990000', signature: sign('1799990000'), now: now),
          throwsA(isA<PayLabException>()));
    });
  });

  group('client', () {
    test('sends auth and idempotency headers, parses the payment', () async {
      late http.Request seen;
      final mock = MockClient((req) async {
        seen = req;
        return http.Response(
            jsonEncode({
              'id': 'pay_1',
              'reference': 'order_1',
              'amount': 500000,
              'amount_received': null,
              'status': 'pending',
              'channel': null,
              'email': 'a@b.co',
              'fee': 0,
              'refunded_amount': 0,
              'checkout_url': 'https://x/checkout/?payment=pay_1',
              'bank_transfer': {
                'account_number': '9900000001',
                'account_name': 'PayLab/Shop',
                'bank_name': 'PayLab Test Bank',
                'expires_at': null
              },
              'metadata': {},
              'failure_reason': null,
              'created_at': '2026-12-07T10:00:00Z',
              'paid_at': null,
            }),
            201);
      });
      final paylab = PayLab('sk_test_abc', baseUrl: 'https://api.test', httpClient: mock);
      final p = await paylab.payments.create(amount: 500000, email: 'a@b.co', reference: 'order_1');
      expect(seen.url.toString(), 'https://api.test/v1/payments');
      expect(seen.headers['Authorization'], 'Bearer sk_test_abc');
      expect(seen.headers['Idempotency-Key'], 'order_1');
      expect(p.bankTransfer!.accountNumber, '9900000001');
      expect(p.isPaid, isFalse);
    });

    test('turns API errors into PayLabException without retrying 4xx', () async {
      var calls = 0;
      final mock = MockClient((req) async {
        calls++;
        return http.Response(
            jsonEncode({
              'error': {
                'type': 'invalid_request_error',
                'code': 'amount_too_small',
                'message': 'Too small',
                'param': 'amount',
                'request_id': 'req_1'
              }
            }),
            400);
      });
      final paylab = PayLab('sk_test_abc', httpClient: mock);
      await expectLater(
        paylab.payments.create(amount: 1, email: 'a@b.co'),
        throwsA(isA<PayLabException>()
            .having((e) => e.code, 'code', 'amount_too_small')
            .having((e) => e.param, 'param', 'amount')),
      );
      expect(calls, 1);
    });

    test('retries 5xx with the same idempotency key', () async {
      final keys = <String?>[];
      final mock = MockClient((req) async {
        keys.add(req.headers['Idempotency-Key']);
        return keys.length < 2
            ? http.Response('{"error":{"code":"internal_error","message":"x"}}', 500)
            : http.Response('{"queued":1}', 200);
      });
      final paylab = PayLab('sk_test_abc', httpClient: mock);
      await paylab.request('POST', '/anything', body: {});
      expect(keys.length, 2);
      expect(keys[0], keys[1]);
    });

    test('refuses a public key', () {
      expect(() => PayLab('pk_test_abc'), throwsArgumentError);
    });
  });
}
