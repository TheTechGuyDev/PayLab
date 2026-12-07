/// PayLab objects. Amounts are in kobo (NGN 1 = 100 kobo).
library;

DateTime? _date(Object? v) => v == null ? null : DateTime.parse(v as String);
int _int(Object? v) => v == null ? 0 : (v as num).toInt();

/// Account details the customer transfers into.
class BankTransferDetails {
  BankTransferDetails(this.raw);
  final Map<String, dynamic> raw;
  String get accountNumber => raw['account_number'] as String;
  String get accountName => raw['account_name'] as String;
  String get bankName => raw['bank_name'] as String;
  DateTime? get expiresAt => _date(raw['expires_at']);
}

class Payment {
  Payment(this.raw);

  /// The full JSON object, for fields not wrapped below.
  final Map<String, dynamic> raw;
  String get id => raw['id'] as String;
  String get reference => raw['reference'] as String;
  int get amount => _int(raw['amount']);
  int? get amountReceived => raw['amount_received'] == null ? null : _int(raw['amount_received']);

  /// pending, processing, succeeded, failed, expired, requires_review, partially_refunded, refunded.
  String get status => raw['status'] as String;
  String? get channel => raw['channel'] as String?;
  String get email => raw['email'] as String;
  int get fee => _int(raw['fee']);
  int get refundedAmount => _int(raw['refunded_amount']);
  String get checkoutUrl => raw['checkout_url'] as String;
  BankTransferDetails? get bankTransfer =>
      raw['bank_transfer'] == null ? null : BankTransferDetails(Map<String, dynamic>.from(raw['bank_transfer'] as Map));
  Map<String, dynamic> get metadata => Map<String, dynamic>.from((raw['metadata'] ?? const {}) as Map);
  String? get failureReason => raw['failure_reason'] as String?;
  DateTime get createdAt => _date(raw['created_at'])!;
  DateTime? get paidAt => _date(raw['paid_at']);

  /// The customer paid in full. Ship the order.
  bool get isPaid => status == 'succeeded' || status == 'partially_refunded' || status == 'refunded';
}

class VirtualAccount {
  VirtualAccount(this.raw);
  final Map<String, dynamic> raw;
  String get id => raw['id'] as String;
  String get accountNumber => raw['account_number'] as String;
  String get accountName => raw['account_name'] as String;
  String get bankName => raw['bank_name'] as String;
  String get status => raw['status'] as String;
  int get totalReceived => _int(raw['total_received']);
}

class Payout {
  Payout(this.raw);
  final Map<String, dynamic> raw;
  String get id => raw['id'] as String;
  String get reference => raw['reference'] as String;
  int get amount => _int(raw['amount']);
  int get fee => _int(raw['fee']);

  /// processing, succeeded, failed, reversed.
  String get status => raw['status'] as String;
  String get accountName => (raw['recipient'] as Map)['account_name'] as String;
  String? get failureReason => raw['failure_reason'] as String?;
}

class Refund {
  Refund(this.raw);
  final Map<String, dynamic> raw;
  String get id => raw['id'] as String;
  String get payment => raw['payment'] as String;
  int get amount => _int(raw['amount']);

  /// pending, processed, failed.
  String get status => raw['status'] as String;
}

class Balance {
  Balance(this.raw);
  final Map<String, dynamic> raw;
  int get available => _int(raw['available']);
  int get pending => _int(raw['pending']);
  int get reserved => _int(raw['reserved']);
}

class Page<T> {
  Page(this.data, this.hasMore, this.nextCursor);
  final List<T> data;
  final bool hasMore;
  final String? nextCursor;
}

/// A webhook event, after its signature has been checked.
class PayLabEvent {
  PayLabEvent(this.raw);
  final Map<String, dynamic> raw;
  String get id => raw['id'] as String;

  /// payment.succeeded, payout.failed, refund.processed and so on.
  String get type => raw['type'] as String;
  String get mode => raw['mode'] as String;
  Map<String, dynamic> get data => Map<String, dynamic>.from(raw['data'] as Map);
}
