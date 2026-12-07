<?php
/**
 * Makes PayLab appear in the WooCommerce block checkout (the default checkout since WooCommerce 8.3).
 *
 * @package PayLab
 */

defined( 'ABSPATH' ) || exit;

use Automattic\WooCommerce\Blocks\Payments\Integrations\AbstractPaymentMethodType;

/**
 * Block checkout integration.
 */
final class PayLab_Blocks_Support extends AbstractPaymentMethodType {
	/** @var string */
	protected $name = 'paylab';

	public function initialize() {
		$this->settings = get_option( 'woocommerce_paylab_settings', array() );
	}

	public function is_active() {
		$gateways = WC()->payment_gateways() ? WC()->payment_gateways()->payment_gateways() : array();
		return isset( $gateways['paylab'] ) && $gateways['paylab']->is_available();
	}

	public function get_payment_method_script_handles() {
		wp_register_script(
			'paylab-blocks',
			PAYLAB_WC_URL . 'assets/js/blocks.js',
			array( 'wc-blocks-registry', 'wc-settings', 'wp-element', 'wp-html-entities' ),
			PAYLAB_WC_VERSION,
			true
		);
		return array( 'paylab-blocks' );
	}

	public function get_payment_method_data() {
		return array(
			'title'       => isset( $this->settings['title'] ) ? $this->settings['title'] : __( 'Bank transfer or card', 'paylab' ),
			'description' => isset( $this->settings['description'] ) ? $this->settings['description'] : '',
			'supports'    => array( 'products', 'refunds' ),
		);
	}
}
