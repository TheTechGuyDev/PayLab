/// An error returned by the PayLab API, or a network failure.
class PayLabException implements Exception {
  PayLabException({
    required this.type,
    required this.code,
    required this.message,
    this.param,
    this.requestId,
    this.statusCode,
  });

  /// invalid_request_error, authentication_error, api_error and so on.
  final String type;

  /// Machine readable, for example `amount_too_large`.
  final String code;
  final String message;

  /// The request field the error is about, if any.
  final String? param;

  /// Quote this when contacting support.
  final String? requestId;
  final int? statusCode;

  /// True when retrying the same request (with the same idempotency key) can succeed.
  bool get isRetryable => statusCode == null || statusCode == 429 || (statusCode ?? 0) >= 500;

  @override
  String toString() => 'PayLabException($code): $message${requestId != null ? ' [$requestId]' : ''}';
}
