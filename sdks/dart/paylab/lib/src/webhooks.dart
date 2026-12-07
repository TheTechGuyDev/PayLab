import 'dart:convert';

import 'package:crypto/crypto.dart';

import 'errors.dart';
import 'models.dart';

/// Checks webhook signatures. PayLab signs `"$timestamp.$rawBody"` with HMAC-SHA256
/// and sends the hex digest in `X-PayLab-Signature`, with the time in `X-PayLab-Timestamp`.
class PayLabWebhooks {
  PayLabWebhooks(this.secret, {this.tolerance = const Duration(minutes: 5)});

  /// The signing secret shown when you added the endpoint.
  final String secret;

  /// Older events are rejected, so a captured request can't be replayed later.
  final Duration tolerance;

  /// Returns the event, or throws [PayLabException] if the signature is wrong.
  /// Pass the raw body exactly as received, before any JSON parsing.
  PayLabEvent verify({required String rawBody, required String? timestamp, required String? signature, DateTime? now}) {
    final ts = int.tryParse(timestamp ?? '');
    if (ts == null || signature == null || signature.isEmpty) {
      throw _bad('Missing X-PayLab-Timestamp or X-PayLab-Signature header.');
    }
    final age = (now ?? DateTime.now()).millisecondsSinceEpoch ~/ 1000 - ts;
    if (age.abs() > tolerance.inSeconds) throw _bad('Webhook timestamp is too old.');
    final expected = Hmac(sha256, utf8.encode(secret)).convert(utf8.encode('$ts.$rawBody')).toString();
    if (!_equal(expected, signature)) throw _bad('Webhook signature does not match.');
    return PayLabEvent(Map<String, dynamic>.from(jsonDecode(rawBody) as Map));
  }

  static bool _equal(String a, String b) {
    if (a.length != b.length) return false;
    var diff = 0;
    for (var i = 0; i < a.length; i++) {
      diff |= a.codeUnitAt(i) ^ b.codeUnitAt(i);
    }
    return diff == 0;
  }

  static PayLabException _bad(String message) =>
      PayLabException(type: 'signature_error', code: 'invalid_signature', message: message, statusCode: 400);
}
