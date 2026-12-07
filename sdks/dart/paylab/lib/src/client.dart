import 'dart:async';
import 'dart:convert';
import 'dart:math';

import 'package:http/http.dart' as http;

import 'errors.dart';
import 'models.dart';

const _version = '0.1.0';

/// PayLab API client. Use it on your server, Dart backend or Supabase/Cloud function.
/// Never put a secret key inside a Flutter app: anyone can pull it out of the build.
class PayLab {
  PayLab(
    this.secretKey, {
    this.baseUrl = 'https://paylab-api.fly.dev',
    this.timeout = const Duration(seconds: 30),
    this.maxRetries = 2,
    http.Client? httpClient,
  }) : _http = httpClient ?? http.Client() {
    if (!secretKey.startsWith('sk_')) {
      throw ArgumentError('Use a PayLab secret key (sk_test_...). Public keys cannot call the API.');
    }
  }

  final String secretKey;
  final String baseUrl;
  final Duration timeout;

  /// Network errors and 5xx responses are retried with the same idempotency key.
  final int maxRetries;
  final http.Client _http;

  late final payments = Payments._(this);
  late final virtualAccounts = VirtualAccounts._(this);
  late final payouts = Payouts._(this);
  late final refunds = Refunds._(this);

  /// Sandbox helpers that only work with test keys.
  late final testing = Testing._(this);

  bool get isTestMode => secretKey.startsWith('sk_test_');

  Future<Balance> balance() async => Balance(await request('GET', '/balance'));

  Future<List<Map<String, dynamic>>> banks() async =>
      List<Map<String, dynamic>>.from((await request('GET', '/banks'))['data'] as List);

  /// Look up the name on a bank account before paying it.
  Future<String> resolveAccount({required String bankCode, required String accountNumber}) async {
    final r =
        await request('POST', '/accounts/resolve', body: {'bank_code': bankCode, 'account_number': accountNumber});
    return r['account_name'] as String;
  }

  /// Call any endpoint. [path] is relative to /v1. POSTs get an idempotency key automatically.
  Future<Map<String, dynamic>> request(
    String method,
    String path, {
    Map<String, dynamic>? body,
    Map<String, String>? query,
    String? idempotencyKey,
  }) async {
    final uri = Uri.parse('${baseUrl.replaceAll(RegExp(r'/$'), '')}/v1$path').replace(queryParameters: query);
    final key = method == 'POST' ? (idempotencyKey ?? _newKey()) : null;
    final headers = {
      'Authorization': 'Bearer $secretKey',
      'Content-Type': 'application/json',
      'User-Agent': 'paylab-dart/$_version',
      if (key != null) 'Idempotency-Key': key,
    };

    for (var attempt = 0;; attempt++) {
      try {
        final req = http.Request(method, uri)..headers.addAll(headers);
        if (body != null) req.body = jsonEncode(body);
        final res = await http.Response.fromStream(await _http.send(req).timeout(timeout));
        final data = res.body.isEmpty ? <String, dynamic>{} : Map<String, dynamic>.from(jsonDecode(res.body) as Map);
        if (res.statusCode < 400) return data;
        final e = Map<String, dynamic>.from((data['error'] ?? const {}) as Map);
        final error = PayLabException(
          type: e['type'] as String? ?? 'api_error',
          code: e['code'] as String? ?? 'http_${res.statusCode}',
          message: e['message'] as String? ?? 'PayLab returned HTTP ${res.statusCode}',
          param: e['param'] as String?,
          requestId: e['request_id'] as String? ?? res.headers['x-request-id'],
          statusCode: res.statusCode,
        );
        if (!error.isRetryable || attempt >= maxRetries) throw error;
      } on PayLabException {
        rethrow;
      } on Object catch (err) {
        if (attempt >= maxRetries) {
          throw PayLabException(
              type: 'api_connection_error', code: 'network_error', message: 'Could not reach PayLab: $err');
        }
      }
      await Future<void>.delayed(Duration(milliseconds: 300 * (1 << attempt)));
    }
  }

  static final _rand = Random.secure();
  static String _newKey() => List.generate(16, (_) => _rand.nextInt(256).toRadixString(16).padLeft(2, '0')).join();

  void close() => _http.close();
}

Page<T> _page<T>(Map<String, dynamic> r, T Function(Map<String, dynamic>) make) => Page(
      (r['data'] as List).map((e) => make(Map<String, dynamic>.from(e as Map))).toList(),
      r['has_more'] == true,
      r['next_cursor'] as String?,
    );

Map<String, String>? _q(int? limit, String? cursor, String? status) {
  final q = {
    if (limit != null) 'limit': '$limit',
    if (cursor != null) 'cursor': cursor,
    if (status != null) 'status': status
  };
  return q.isEmpty ? null : q;
}

class Payments {
  Payments._(this._c);
  final PayLab _c;

  /// Start a payment. Send the customer to [Payment.checkoutUrl], or show
  /// [Payment.bankTransfer] details in your own UI. [amount] is in kobo.
  Future<Payment> create({
    required int amount,
    required String email,
    String? reference,
    String? callbackUrl,
    List<String>? channels,
    Duration? expiresIn,
    Map<String, dynamic>? metadata,
    String? idempotencyKey,
  }) async =>
      Payment(await _c.request('POST', '/payments',
          body: {
            'amount': amount,
            'email': email,
            if (reference != null) 'reference': reference,
            if (callbackUrl != null) 'callback_url': callbackUrl,
            if (channels != null) 'channels': channels,
            if (expiresIn != null) 'expires_in': expiresIn.inSeconds,
            if (metadata != null) 'metadata': metadata,
          },
          idempotencyKey: idempotencyKey ?? reference));

  Future<Payment> retrieve(String id) async => Payment(await _c.request('GET', '/payments/$id'));

  /// Check a payment by your own reference. Always do this before giving value.
  Future<Payment> verify(String reference) async =>
      Payment(await _c.request('GET', '/payments/verify/${Uri.encodeComponent(reference)}'));

  Future<Page<Payment>> list({int? limit, String? cursor, String? status}) async =>
      _page(await _c.request('GET', '/payments', query: _q(limit, cursor, status)), Payment.new);
}

class VirtualAccounts {
  VirtualAccounts._(this._c);
  final PayLab _c;

  /// A permanent account number for one customer (static), or a one-off one for an exact amount (dynamic).
  Future<VirtualAccount> create({
    required String email,
    String? name,
    bool permanent = true,
    int? amount,
    String? reference,
    Map<String, dynamic>? metadata,
  }) async =>
      VirtualAccount(await _c.request('POST', '/virtual-accounts', body: {
        'type': permanent ? 'static' : 'dynamic',
        'customer': {'email': email, if (name != null) 'name': name},
        if (amount != null) 'amount': amount,
        if (reference != null) 'reference': reference,
        if (metadata != null) 'metadata': metadata,
      }));

  Future<VirtualAccount> retrieve(String id) async => VirtualAccount(await _c.request('GET', '/virtual-accounts/$id'));

  Future<Page<VirtualAccount>> list({int? limit, String? cursor}) async =>
      _page(await _c.request('GET', '/virtual-accounts', query: _q(limit, cursor, null)), VirtualAccount.new);
}

class Payouts {
  Payouts._(this._c);
  final PayLab _c;

  /// Send money from your available balance. [reference] must be unique: reusing it
  /// returns the first payout instead of paying twice.
  Future<Payout> create({
    required int amount,
    required String bankCode,
    required String accountNumber,
    required String reference,
    String? narration,
    String? accountName,
  }) async =>
      Payout(await _c.request('POST', '/payouts',
          body: {
            'amount': amount,
            'bank_code': bankCode,
            'account_number': accountNumber,
            'reference': reference,
            if (narration != null) 'narration': narration,
            if (accountName != null) 'account_name': accountName,
          },
          idempotencyKey: reference));

  Future<Payout> retrieve(String id) async => Payout(await _c.request('GET', '/payouts/$id'));

  Future<Page<Payout>> list({int? limit, String? cursor, String? status}) async =>
      _page(await _c.request('GET', '/payouts', query: _q(limit, cursor, status)), Payout.new);
}

class Refunds {
  Refunds._(this._c);
  final PayLab _c;

  /// Refund all of a payment, or [amount] kobo of it. [payment] is its ID or your reference.
  Future<Refund> create({required String payment, int? amount, String? reason, String? idempotencyKey}) async =>
      Refund(await _c.request('POST', '/refunds',
          body: {'payment': payment, if (amount != null) 'amount': amount, if (reason != null) 'reason': reason},
          idempotencyKey: idempotencyKey));

  Future<Refund> retrieve(String id) async => Refund(await _c.request('GET', '/refunds/$id'));
}

/// Test mode only. Make the simulated bank do things on demand.
class Testing {
  Testing._(this._c);
  final PayLab _c;

  /// Pretend a customer transferred [amount] kobo into [accountNumber].
  Future<Map<String, dynamic>> simulateTransfer(String accountNumber, int amount, {String? senderName}) =>
      _c.request('POST', '/test/virtual-accounts/$accountNumber/credit',
          body: {'amount': amount, if (senderName != null) 'sender_name': senderName});

  /// Finish a pending payment. [outcome]: succeeded, failed or timeout.
  Future<Payment> completePayment(String id, {String outcome = 'succeeded', String channel = 'card'}) async =>
      Payment(await _c.request('POST', '/test/payments/$id/complete', body: {'outcome': outcome, 'channel': channel}));

  /// Finish a processing payout. [outcome]: succeeded, failed or reversed.
  Future<Payout> completePayout(String id, {String outcome = 'succeeded'}) async =>
      Payout(await _c.request('POST', '/test/payouts/$id/complete', body: {'outcome': outcome}));

  /// Move today's pending balance to available now instead of at 5 pm.
  Future<Map<String, dynamic>> runSettlement() => _c.request('POST', '/test/settlements/run');
}
