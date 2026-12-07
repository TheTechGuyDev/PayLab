/// Shows the PayLab checkout in your Flutter app.
///
/// Your backend creates the payment with your secret key and gives the app the
/// `checkout_url`. The app opens it with [PayLabCheckout.open], then asks the backend
/// to verify the payment before giving value. The app never sees a secret key.
library paylab_flutter;

import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:webview_flutter/webview_flutter.dart';

/// What happened in the checkout. This is a hint for your UI only:
/// always confirm with your backend (GET /v1/payments/verify/:reference).
class PayLabCheckoutResult {
  const PayLabCheckoutResult._(this.reference, this.cancelled);

  /// The payment reference PayLab sent back, when the customer finished.
  final String? reference;

  /// The customer closed the checkout before finishing.
  final bool cancelled;

  /// The customer reached the end of the checkout. Verify on your backend next.
  bool get completed => !cancelled;

  @override
  String toString() => cancelled ? 'PayLabCheckoutResult(cancelled)' : 'PayLabCheckoutResult(reference: $reference)';
}

class PayLabCheckout {
  PayLabCheckout._();

  /// Opens [checkoutUrl] full screen. When PayLab sends the customer to [callbackUrl]
  /// (the `callback_url` your backend used to create the payment), the checkout
  /// closes and you get the reference.
  ///
  /// [callbackUrl] does not need to be a real page: it is only used to spot the end
  /// of the checkout, for example `https://yourapp.com/paylab/done`.
  ///
  /// On Flutter web the checkout opens in the same tab instead, and your app gets
  /// control back at [callbackUrl] with `?reference=` in the address. This returns
  /// `null` in that case.
  static Future<PayLabCheckoutResult?> open(
    BuildContext context, {
    required String checkoutUrl,
    required String callbackUrl,
    String title = 'Secure payment',
  }) async {
    if (kIsWeb) {
      await launchUrl(Uri.parse(checkoutUrl), webOnlyWindowName: '_self');
      return null;
    }
    final result = await Navigator.of(context).push<PayLabCheckoutResult>(
      MaterialPageRoute(
        fullscreenDialog: true,
        builder: (_) => _CheckoutPage(checkoutUrl: checkoutUrl, callbackUrl: callbackUrl, title: title),
      ),
    );
    return result ?? const PayLabCheckoutResult._(null, true);
  }
}

class _CheckoutPage extends StatefulWidget {
  const _CheckoutPage({required this.checkoutUrl, required this.callbackUrl, required this.title});

  final String checkoutUrl;
  final String callbackUrl;
  final String title;

  @override
  State<_CheckoutPage> createState() => _CheckoutPageState();
}

class _CheckoutPageState extends State<_CheckoutPage> {
  late final WebViewController _controller;
  var _loading = true;
  String? _error;
  var _done = false;

  @override
  void initState() {
    super.initState();
    _controller = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setNavigationDelegate(
        NavigationDelegate(
          onNavigationRequest: (request) {
            if (_isCallback(request.url)) {
              _finish(Uri.parse(request.url).queryParameters['reference']);
              return NavigationDecision.prevent;
            }
            return NavigationDecision.navigate;
          },
          onPageStarted: (_) => setState(() => _loading = true),
          onPageFinished: (_) => setState(() => _loading = false),
          onWebResourceError: (e) {
            if (e.isForMainFrame ?? true)
              setState(() => _error = 'Could not load the checkout. Check your connection and try again.');
          },
        ),
      )
      ..loadRequest(Uri.parse(widget.checkoutUrl));
  }

  bool _isCallback(String url) {
    final target = Uri.parse(widget.callbackUrl);
    final u = Uri.tryParse(url);
    return u != null && u.host == target.host && u.path == target.path;
  }

  void _finish(String? reference) {
    if (_done) return;
    _done = true;
    Navigator.of(context).pop(PayLabCheckoutResult._(reference, false));
  }

  void _retry() {
    setState(() => _error = null);
    _controller.loadRequest(Uri.parse(widget.checkoutUrl));
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(widget.title),
        leading: IconButton(
          icon: const Icon(Icons.close),
          tooltip: 'Cancel payment',
          onPressed: () => Navigator.of(context).pop(const PayLabCheckoutResult._(null, true)),
        ),
        bottom: _loading
            ? const PreferredSize(preferredSize: Size.fromHeight(2), child: LinearProgressIndicator(minHeight: 2))
            : null,
      ),
      body: _error == null
          ? WebViewWidget(controller: _controller)
          : Center(
              child: Padding(
                padding: const EdgeInsets.all(24),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(_error!, textAlign: TextAlign.center),
                    const SizedBox(height: 16),
                    FilledButton(onPressed: _retry, child: const Text('Try again')),
                  ],
                ),
              ),
            ),
    );
  }
}
