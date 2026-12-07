// Example: the app asks its own backend to start a payment, opens the checkout,
// then asks the backend whether it was paid. See examples/nova-supabase for the backend.
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'package:paylab_flutter/paylab_flutter.dart';

const backend = 'https://YOUR-PROJECT.supabase.co/functions/v1';
const callbackUrl = 'https://nova.app/paylab/done';

/// The signed-in user's Supabase access token (Supabase.instance.client.auth.currentSession?.accessToken).
String userToken() => 'USER_ACCESS_TOKEN';

void main() => runApp(const MaterialApp(home: FundWalletPage()));

class FundWalletPage extends StatefulWidget {
  const FundWalletPage({super.key});
  @override
  State<FundWalletPage> createState() => _FundWalletPageState();
}

class _FundWalletPageState extends State<FundWalletPage> {
  String _status = '';

  Future<void> _fund() async {
    setState(() => _status = 'Starting payment');
    // 1. Your backend creates the payment with the secret key.
    final res = await http.post(
      Uri.parse('$backend/paylab-create-payment'),
      headers: {'Content-Type': 'application/json', 'Authorization': 'Bearer ${userToken()}'},
      body: jsonEncode({'amount_naira': 5000}),
    );
    final start = jsonDecode(res.body) as Map<String, dynamic>;
    if (!mounted) return;

    // 2. Show the checkout.
    final result = await PayLabCheckout.open(
      context,
      checkoutUrl: start['checkout_url'] as String,
      callbackUrl: callbackUrl,
    );
    if (result == null || result.cancelled) {
      setState(() => _status = 'Payment cancelled');
      return;
    }

    // 3. Ask your backend. Only it can confirm the money arrived.
    final check = await http.get(
      Uri.parse('$backend/paylab-verify?reference=${result.reference}'),
      headers: {'Authorization': 'Bearer ${userToken()}'},
    );
    final paid = (jsonDecode(check.body) as Map<String, dynamic>)['paid'] == true;
    setState(() => _status = paid ? 'Wallet funded' : 'Payment not confirmed yet. We will update you.');
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Fund wallet')),
    body: Center(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          FilledButton(onPressed: _fund, child: const Text('Add NGN 5,000')),
          const SizedBox(height: 16),
          Text(_status),
        ],
      ),
    ),
  );
}
