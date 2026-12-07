<?php
/**
 * Small PayLab API client built on the WordPress HTTP API.
 *
 * @package PayLab
 */

defined( 'ABSPATH' ) || exit;

/**
 * Thrown when the PayLab API returns an error.
 */
class PayLab_Exception extends Exception {
	/** @var string PayLab error code, for example "amount_too_large". */
	public $error_code;

	/**
	 * @param string $message    Message from the API.
	 * @param string $error_code PayLab error code.
	 * @param int    $status     HTTP status.
	 */
	public function __construct( $message, $error_code = 'error', $status = 0 ) {
		parent::__construct( $message, $status );
		$this->error_code = $error_code;
	}
}

/**
 * Talks to https://paylab-api.fly.dev/v1 with a secret key.
 */
class PayLab_Client {
	/** @var string */
	private $base;
	/** @var string */
	private $secret_key;

	/**
	 * @param string $api_url    API origin, without /v1.
	 * @param string $secret_key sk_test_... key.
	 */
	public function __construct( $api_url, $secret_key ) {
		$this->base       = untrailingslashit( $api_url ) . '/v1';
		$this->secret_key = $secret_key;
	}

	/**
	 * Send a request and return the decoded JSON body.
	 *
	 * @param string      $method          GET or POST.
	 * @param string      $path            Path after /v1, starting with a slash.
	 * @param array|null  $body            JSON body.
	 * @param string|null $idempotency_key Makes POST retries safe.
	 * @return array
	 * @throws PayLab_Exception When the request fails.
	 */
	public function request( $method, $path, $body = null, $idempotency_key = null ) {
		$headers = array(
			'Authorization' => 'Bearer ' . $this->secret_key,
			'Content-Type'  => 'application/json',
			'User-Agent'    => 'paylab-woocommerce/' . PAYLAB_WC_VERSION,
		);
		if ( $idempotency_key ) {
			$headers['Idempotency-Key'] = $idempotency_key;
		}
		$args = array(
			'method'  => $method,
			'headers' => $headers,
			'timeout' => 30,
		);
		if ( null !== $body ) {
			$args['body'] = wp_json_encode( $body );
		}

		$response = wp_remote_request( $this->base . $path, $args );
		if ( is_wp_error( $response ) ) {
			throw new PayLab_Exception( 'Could not reach PayLab: ' . $response->get_error_message(), 'network_error' );
		}
		$status = (int) wp_remote_retrieve_response_code( $response );
		$data   = json_decode( wp_remote_retrieve_body( $response ), true );
		if ( $status >= 400 ) {
			$err = is_array( $data ) && isset( $data['error'] ) ? $data['error'] : array();
			throw new PayLab_Exception(
				isset( $err['message'] ) ? $err['message'] : 'PayLab returned HTTP ' . $status,
				isset( $err['code'] ) ? $err['code'] : 'http_' . $status,
				$status
			);
		}
		return is_array( $data ) ? $data : array();
	}

	/**
	 * Check a webhook came from PayLab: HMAC-SHA256 of "timestamp.body", sent less than 5 minutes ago.
	 *
	 * @param string $raw_body  Exact request body.
	 * @param string $timestamp X-PayLab-Timestamp header.
	 * @param string $signature X-PayLab-Signature header.
	 * @param string $secret    Webhook signing secret (whsec_...).
	 * @return bool
	 */
	public static function verify_signature( $raw_body, $timestamp, $signature, $secret ) {
		if ( ! $secret || ! $timestamp || ! $signature || ! ctype_digit( (string) $timestamp ) ) {
			return false;
		}
		if ( abs( time() - (int) $timestamp ) > 300 ) {
			return false;
		}
		$expected = hash_hmac( 'sha256', $timestamp . '.' . $raw_body, $secret );
		return hash_equals( $expected, (string) $signature );
	}
}
