/* PayLab in the WooCommerce block checkout. No build step: uses WordPress globals. */
( function () {
	const { registerPaymentMethod } = window.wc.wcBlocksRegistry;
	const { getSetting } = window.wc.wcSettings;
	const { createElement } = window.wp.element;
	const { decodeEntities } = window.wp.htmlEntities;

	const data = getSetting( 'paylab_data', {} );
	const title = decodeEntities( data.title || 'Bank transfer or card' );
	const Content = () => createElement( 'p', null, decodeEntities( data.description || '' ) );

	registerPaymentMethod( {
		name: 'paylab',
		label: createElement( 'span', null, title ),
		ariaLabel: title,
		content: createElement( Content ),
		edit: createElement( Content ),
		canMakePayment: () => true,
		supports: { features: data.supports || [ 'products' ] },
	} );
} )();
