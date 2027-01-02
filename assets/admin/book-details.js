( function ( wp, settings ) {
	var el = wp.element.createElement;
	var __ = wp.i18n.__;
	var components = wp.components;

	function BookDetails() {
		var post = wp.data.useSelect( function ( select ) {
			var editor = select( 'core/editor' );
			return {
				type: editor.getCurrentPostType(),
				categories: editor.getEditedPostAttribute( 'categories' ) || [],
				meta: editor.getEditedPostAttribute( 'meta' ) || {},
			};
		}, [] );
		var editPost = wp.data.useDispatch( 'core/editor' ).editPost;

		var inReading = post.categories.some( function ( id ) {
			return settings.categories.indexOf( id ) !== -1;
		} );
		if ( post.type !== 'post' || ! inReading ) {
			return null;
		}

		function field( key ) {
			return {
				__nextHasNoMarginBottom: true,
				__next40pxDefaultSize: true,
				value: post.meta[ key ] || '',
				onChange: function ( value ) {
					var meta = {};
					meta[ key ] = value;
					editPost( { meta: meta } );
				},
			};
		}

		return el(
			wp.editor.PluginDocumentSettingPanel,
			{ name: 'stanza-book-details', title: __( 'Book details', 'stanza' ) },
			el( components.__experimentalVStack || 'div', { spacing: 4 },
				el( components.SelectControl, Object.assign( field( 'stanza_book_format' ), {
					label: __( 'Format', 'stanza' ),
					options: [ { value: '', label: __( 'Not set', 'stanza' ) } ].concat( Object.keys( settings.formats ).map( function ( key ) {
						return { value: key, label: settings.formats[ key ] };
					} ) ),
				} ) ),
				el( components.TextControl, Object.assign( field( 'stanza_book_url' ), {
					label: __( 'Link', 'stanza' ),
					type: 'url',
					placeholder: 'https://',
				} ) ),
				el( 'p', { style: { margin: 0 } }, __( 'Cover: the featured image. Author: a tag. Status: tick Reading now, Up next or Finished under Categories.', 'stanza' ) )
			)
		);
	}

	wp.plugins.registerPlugin( 'stanza-book-details', { render: BookDetails } );
} )( window.wp, window.stanzaBooks );
