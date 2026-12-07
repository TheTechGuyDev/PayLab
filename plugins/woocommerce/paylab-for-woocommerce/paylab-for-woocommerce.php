<?php
/**
 * Plugin Name:       PayLab for WooCommerce
 * Plugin URI:        https://thetechguydev.github.io/PayLab/docs/woocommerce/
 * Description:       Take bank transfer and card payments in Naira with PayLab. Simulation only until PayLab is licensed.
 * Version:           0.1.0
 * Requires at least: 6.2
 * Requires PHP:      7.4
 * Author:            PayLab
 * License:           GPL-2.0-or-later
 * Text Domain:       paylab
 * WC requires at least: 7.6
 * WC tested up to:   9.4
 */

defined( 'ABSPATH' ) || exit;

define( 'PAYLAB_WC_VERSION', '0.1.0' );
define( 'PAYLAB_WC_FILE', __FILE__ );
define( 'PAYLAB_WC_DIR', plugin_dir_path( __FILE__ ) );
define( 'PAYLAB_WC_URL', plugin_dir_url( __FILE__ ) );

// Works with WooCommerce's order tables (HPOS) and the block checkout.
add_action(
	'before_woocommerce_init',
	function () {
		if ( class_exists( \Automattic\WooCommerce\Utilities\FeaturesUtil::class ) ) {
			\Automattic\WooCommerce\Utilities\FeaturesUtil::declare_compatibility( 'custom_order_tables', __FILE__, true );
			\Automattic\WooCommerce\Utilities\FeaturesUtil::declare_compatibility( 'cart_checkout_blocks', __FILE__, true );
		}
	}
);

add_action(
	'plugins_loaded',
	function () {
		if ( ! class_exists( 'WC_Payment_Gateway' ) ) {
			add_action(
				'admin_notices',
				function () {
					echo '<div class="notice notice-error"><p>' . esc_html__( 'PayLab for WooCommerce needs WooCommerce to be installed and active.', 'paylab' ) . '</p></div>';
				}
			);
			return;
		}
		require_once PAYLAB_WC_DIR . 'includes/class-paylab-client.php';
		require_once PAYLAB_WC_DIR . 'includes/class-wc-gateway-paylab.php';

		add_filter(
			'woocommerce_payment_gateways',
			function ( $gateways ) {
				$gateways[] = 'WC_Gateway_PayLab';
				return $gateways;
			}
		);
	}
);

add_action(
	'woocommerce_blocks_loaded',
	function () {
		if ( ! class_exists( \Automattic\WooCommerce\Blocks\Payments\Integrations\AbstractPaymentMethodType::class ) ) {
			return;
		}
		require_once PAYLAB_WC_DIR . 'includes/class-paylab-blocks.php';
		add_action(
			'woocommerce_blocks_payment_method_type_registration',
			function ( $registry ) {
				$registry->register( new PayLab_Blocks_Support() );
			}
		);
	}
);

add_filter(
	'plugin_action_links_' . plugin_basename( __FILE__ ),
	function ( $links ) {
		$url = admin_url( 'admin.php?page=wc-settings&tab=checkout&section=paylab' );
		array_unshift( $links, '<a href="' . esc_url( $url ) . '">' . esc_html__( 'Settings', 'paylab' ) . '</a>' );
		return $links;
	}
);
