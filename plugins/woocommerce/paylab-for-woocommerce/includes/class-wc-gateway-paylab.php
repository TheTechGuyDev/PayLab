<?php
/**
 * PayLab payment gateway for WooCommerce.
 *
 * Flow: the customer places the order, we create a PayLab payment and send them to the
 * PayLab checkout. They come back to our return URL, and PayLab also sends a signed
 * webhook. Either one completes the order, after we confirm the payment with the API.
 *
 * @package PayLab
 */

defined( 'ABSPATH' ) || exit;

/**
 * WooCommerce gateway.
 */
class WC_Gateway_PayLab extends WC_Payment_Gateway {

	const META_REFERENCE = '_paylab_reference';
	const META_PAYMENT   = '_paylab_payment_id';

	/** @var string */
	public $secret_key;
	/** @var string */
	public $webhook_secret;
	/** @var string */
	public $api_url;
	/** @var bool */
	public $debug;

	public function __construct() {
		$this->id                 = 'paylab';
		$this->method_title       = __( 'PayLab', 'paylab' );
		$this->method_description = __( 'Bank transfer and card payments in Naira. PayLab is in simulation: no real money moves yet.', 'paylab' );
		$this->has_fields         = false;
		$this->supports           = array( 'products', 'refunds' );
		$this->icon               = '';

		$this->init_form_fields();
		$this->init_settings();

		$this->title          = $this->get_option( 'title' );
		$this->description    = $this->get_option( 'description' );
		$this->secret_key     = trim( $this->get_option( 'secret_key' ) );
		$this->webhook_secret = trim( $this->get_option( 'webhook_secret' ) );
		$this->api_url        = trim( $this->get_option( 'api_url', 'https://paylab-api.fly.dev' ) );
		$this->debug          = 'yes' === $this->get_option( 'debug' );

		add_action( 'woocommerce_update_options_payment_gateways_' . $this->id, array( $this, 'process_admin_options' ) );
		add_action( 'woocommerce_api_paylab_return', array( $this, 'handle_return' ) );
		add_action( 'woocommerce_api_paylab_webhook', array( $this, 'handle_webhook' ) );
	}

	public function init_form_fields() {
		$webhook_url = add_query_arg( 'wc-api', 'paylab_webhook', home_url( '/' ) );
		$this->form_fields = array(
			'enabled'        => array(
				'title'   => __( 'Enable', 'paylab' ),
				'type'    => 'checkbox',
				'label'   => __( 'Take payments with PayLab', 'paylab' ),
				'default' => 'no',
			),
			'title'          => array(
				'title'   => __( 'Title at checkout', 'paylab' ),
				'type'    => 'text',
				'default' => __( 'Bank transfer or card', 'paylab' ),
			),
			'description'    => array(
				'title'   => __( 'Description at checkout', 'paylab' ),
				'type'    => 'textarea',
				'default' => __( 'Pay by bank transfer to a one-time account, or by card. Secured by PayLab.', 'paylab' ),
			),
			'secret_key'     => array(
				'title'       => __( 'Secret key', 'paylab' ),
				'type'        => 'password',
				'description' => __( 'From your PayLab dashboard, Developers, API keys. Starts with sk_test_.', 'paylab' ),
			),
			'webhook_secret' => array(
				'title'       => __( 'Webhook signing secret', 'paylab' ),
				'type'        => 'password',
				/* translators: %s: webhook URL */
				'description' => sprintf( __( 'In your PayLab dashboard, add this webhook URL: %s, then paste the signing secret it shows you.', 'paylab' ), '<code>' . esc_html( $webhook_url ) . '</code>' ),
			),
			'api_url'        => array(
				'title'       => __( 'API URL', 'paylab' ),
				'type'        => 'text',
				'default'     => 'https://paylab-api.fly.dev',
				'description' => __( 'Leave as is unless PayLab support tells you otherwise.', 'paylab' ),
			),
			'debug'          => array(
				'title'   => __( 'Debug log', 'paylab' ),
				'type'    => 'checkbox',
				'label'   => __( 'Write PayLab requests to WooCommerce, Status, Logs', 'paylab' ),
				'default' => 'no',
			),
		);
	}

	/** Only offer PayLab for Naira stores with a key set. */
	public function is_available() {
		if ( ! parent::is_available() || ! $this->secret_key ) {
			return false;
		}
		return 'NGN' === get_woocommerce_currency();
	}

	/** Warn about a live key: PayLab only issues test keys while in simulation. */
	public function process_admin_options() {
		$saved = parent::process_admin_options();
		$key   = trim( $this->get_option( 'secret_key' ) );
		if ( $key && 0 !== strpos( $key, 'sk_test_' ) && 0 !== strpos( $key, 'sk_live_' ) ) {
			WC_Admin_Settings::add_error( __( 'That does not look like a PayLab secret key. It should start with sk_test_.', 'paylab' ) );
		}
		return $saved;
	}

	private function client() {
		return new PayLab_Client( $this->api_url, $this->secret_key );
	}

	private function log( $message, $level = 'info' ) {
		if ( $this->debug || 'error' === $level ) {
			wc_get_logger()->log( $level, $message, array( 'source' => 'paylab' ) );
		}
	}

	/** Order total in kobo. */
	private static function kobo( $amount ) {
		return (int) round( (float) $amount * 100 );
	}

	/**
	 * Create the PayLab payment and send the customer to PayLab checkout.
	 *
	 * @param int $order_id Order ID.
	 * @return array
	 */
	public function process_payment( $order_id ) {
		$order = wc_get_order( $order_id );

		// One reference per attempt. It carries the order ID so we can find the order again.
		$reference = 'wc_' . $order->get_id() . '_' . strtolower( wp_generate_password( 8, false ) );
		$return    = add_query_arg( 'wc-api', 'paylab_return', home_url( '/' ) );

		try {
			$payment = $this->client()->request(
				'POST',
				'/payments',
				array(
					'amount'       => self::kobo( $order->get_total() ),
					'email'        => $order->get_billing_email(),
					'reference'    => $reference,
					'callback_url' => $return,
					'channels'     => array( 'bank_transfer', 'card' ),
					'metadata'     => array(
						'order_id' => (string) $order->get_id(),
						'store'    => home_url( '/' ),
						'customer' => trim( $order->get_billing_first_name() . ' ' . $order->get_billing_last_name() ),
					),
				),
				$reference
			);
		} catch ( PayLab_Exception $e ) {
			$this->log( 'Create payment failed for order ' . $order_id . ': ' . $e->getMessage(), 'error' );
			wc_add_notice( __( 'We could not start your payment. Please try again.', 'paylab' ) . ' ' . esc_html( $e->getMessage() ), 'error' );
			return array( 'result' => 'failure' );
		}

		$order->update_meta_data( self::META_REFERENCE, $reference );
		$order->update_meta_data( self::META_PAYMENT, $payment['id'] );
		$order->update_status( 'pending', __( 'Waiting for the customer to pay on PayLab.', 'paylab' ) );
		$order->save();
		$this->log( 'Created ' . $payment['id'] . ' for order ' . $order_id );

		return array(
			'result'   => 'success',
			'redirect' => $payment['checkout_url'],
		);
	}

	/**
	 * Find the order for a PayLab reference (wc_{order id}_{random}).
	 *
	 * @param string $reference PayLab reference.
	 * @return WC_Order|null
	 */
	private function order_for( $reference ) {
		if ( ! preg_match( '/^wc_(\d+)_[a-z0-9]+$/', (string) $reference, $m ) ) {
			return null;
		}
		$order = wc_get_order( (int) $m[1] );
		if ( ! $order || $order->get_meta( self::META_REFERENCE ) !== $reference ) {
			return null;
		}
		return $order;
	}

	/**
	 * Ask PayLab for the payment's status and update the order to match.
	 * Never trusts the browser or the webhook body on its own.
	 *
	 * @param WC_Order $order     The order.
	 * @param string   $reference PayLab reference.
	 * @return string The PayLab status.
	 */
	private function sync_order( $order, $reference ) {
		$payment = $this->client()->request( 'GET', '/payments/verify/' . rawurlencode( $reference ) );
		$status  = isset( $payment['status'] ) ? $payment['status'] : 'pending';

		if ( in_array( $status, array( 'succeeded', 'partially_refunded', 'refunded' ), true ) ) {
			if ( ! $order->is_paid() ) {
				$received = isset( $payment['amount_received'] ) ? (int) $payment['amount_received'] : 0;
				if ( $received < self::kobo( $order->get_total() ) ) {
					$order->update_status( 'on-hold', __( 'PayLab reports less money than the order total. Check before shipping.', 'paylab' ) );
				} else {
					$order->payment_complete( $payment['id'] );
					/* translators: 1: channel, 2: PayLab payment ID */
					$order->add_order_note( sprintf( __( 'Paid with PayLab (%1$s). Payment %2$s.', 'paylab' ), str_replace( '_', ' ', (string) $payment['channel'] ), $payment['id'] ) );
				}
			}
		} elseif ( 'requires_review' === $status ) {
			if ( ! $order->has_status( 'on-hold' ) ) {
				$order->update_status( 'on-hold', __( 'The customer sent a different amount. PayLab is holding the money for review.', 'paylab' ) );
			}
		} elseif ( in_array( $status, array( 'failed', 'expired' ), true ) ) {
			if ( ! $order->is_paid() && ! $order->has_status( 'failed' ) ) {
				/* translators: %s: status */
				$order->update_status( 'failed', sprintf( __( 'PayLab payment %s.', 'paylab' ), $status ) );
			}
		}
		return $status;
	}

	/** The customer is back from PayLab checkout: ?wc-api=paylab_return&reference=... */
	public function handle_return() {
		$reference = isset( $_GET['reference'] ) ? sanitize_text_field( wp_unslash( $_GET['reference'] ) ) : ''; // phpcs:ignore WordPress.Security.NonceVerification
		$order     = $this->order_for( $reference );
		if ( ! $order ) {
			wp_safe_redirect( wc_get_page_permalink( 'shop' ) );
			exit;
		}
		try {
			$status = $this->sync_order( $order, $reference );
		} catch ( PayLab_Exception $e ) {
			$this->log( 'Verify failed for ' . $reference . ': ' . $e->getMessage(), 'error' );
			$status = 'pending';
		}
		if ( in_array( $status, array( 'failed', 'expired' ), true ) ) {
			wc_add_notice( __( 'Your payment did not go through. Please try again.', 'paylab' ), 'error' );
			wp_safe_redirect( $order->get_checkout_payment_url() );
			exit;
		}
		// Paid, held or still processing: the thank-you page shows the order status.
		WC()->cart && WC()->cart->empty_cart();
		wp_safe_redirect( $this->get_return_url( $order ) );
		exit;
	}

	/** Signed webhook from PayLab: ?wc-api=paylab_webhook */
	public function handle_webhook() {
		$raw = file_get_contents( 'php://input' );
		$ts  = isset( $_SERVER['HTTP_X_PAYLAB_TIMESTAMP'] ) ? sanitize_text_field( wp_unslash( $_SERVER['HTTP_X_PAYLAB_TIMESTAMP'] ) ) : '';
		$sig = isset( $_SERVER['HTTP_X_PAYLAB_SIGNATURE'] ) ? sanitize_text_field( wp_unslash( $_SERVER['HTTP_X_PAYLAB_SIGNATURE'] ) ) : '';

		if ( ! PayLab_Client::verify_signature( $raw, $ts, $sig, $this->webhook_secret ) ) {
			$this->log( 'Rejected a webhook with a bad signature.', 'error' );
			status_header( 401 );
			exit( 'bad signature' );
		}

		$event = json_decode( $raw, true );
		$type  = isset( $event['type'] ) ? $event['type'] : '';
		$data  = isset( $event['data'] ) && is_array( $event['data'] ) ? $event['data'] : array();
		$this->log( 'Webhook ' . $type . ' ' . ( isset( $event['id'] ) ? $event['id'] : '' ) );

		if ( 0 === strpos( $type, 'payment.' ) && ! empty( $data['reference'] ) ) {
			$order = $this->order_for( $data['reference'] );
			if ( $order ) {
				try {
					$this->sync_order( $order, $data['reference'] );
				} catch ( PayLab_Exception $e ) {
					// Ask PayLab to retry later.
					status_header( 503 );
					exit( 'retry' );
				}
			}
		}
		status_header( 200 );
		exit( 'ok' );
	}

	/**
	 * Refund from the WooCommerce order screen.
	 *
	 * @param int        $order_id Order ID.
	 * @param float|null $amount   Amount in Naira.
	 * @param string     $reason   Reason.
	 * @return bool|WP_Error
	 */
	public function process_refund( $order_id, $amount = null, $reason = '' ) {
		$order      = wc_get_order( $order_id );
		$payment_id = $order ? $order->get_meta( self::META_PAYMENT ) : '';
		if ( ! $payment_id ) {
			return new WP_Error( 'paylab_refund', __( 'This order has no PayLab payment.', 'paylab' ) );
		}
		$body = array(
			'payment' => $payment_id,
			'reason'  => $reason ? substr( $reason, 0, 200 ) : null,
		);
		if ( null !== $amount ) {
			$body['amount'] = self::kobo( $amount );
		}
		// Same key for the same refund attempt, so a double click does not refund twice.
		$key = 'wc_refund_' . $order_id . '_' . count( $order->get_refunds() ) . '_' . ( null === $amount ? 'full' : self::kobo( $amount ) );
		try {
			$refund = $this->client()->request( 'POST', '/refunds', array_filter( $body, fn( $v ) => null !== $v ), $key );
		} catch ( PayLab_Exception $e ) {
			return new WP_Error( 'paylab_refund', $e->getMessage() );
		}
		/* translators: 1: amount, 2: refund ID, 3: status */
		$order->add_order_note( sprintf( __( 'PayLab refund of %1$s started (%2$s, %3$s).', 'paylab' ), wc_price( $amount ), $refund['id'], $refund['status'] ) );
		return true;
	}
}
