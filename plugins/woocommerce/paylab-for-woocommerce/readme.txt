=== PayLab for WooCommerce ===
Contributors: paylab
Tags: payments, nigeria, naira, bank transfer, woocommerce
Requires at least: 6.2
Tested up to: 6.7
Requires PHP: 7.4
Stable tag: 0.1.0
License: GPLv2 or later

Take bank transfer and card payments in Naira with PayLab.

== Description ==

Customers pay by bank transfer into a one-time account number, or by card, on the PayLab checkout page. Orders complete automatically when the money arrives.

PayLab is in simulation while it applies to the CBN Regulatory Sandbox. No real money moves.

* Works with the classic and block checkout
* Works with WooCommerce order tables (HPOS)
* Refunds from the order screen
* Signed webhooks, so orders update even if the customer closes the tab
* Wrong amounts put the order on hold instead of completing it

== Installation ==

1. Upload the zip in Plugins, Add New, Upload Plugin, then activate.
2. Set your store currency to Nigerian naira in WooCommerce, Settings, General.
3. Go to WooCommerce, Settings, Payments, PayLab.
4. Paste your secret key from the PayLab dashboard (Developers, API keys).
5. In the PayLab dashboard, add the webhook URL shown on the settings page, then paste its signing secret back here.
6. Tick Enable and save.

== Testing ==

On the PayLab checkout page, use "Simulate payment" or the test card 5060 9900 0000 0001. Use 5060 9900 0000 0002 to see a decline.

== Changelog ==

= 0.1.0 =
* First release.
