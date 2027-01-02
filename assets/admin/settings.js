( function ( wp, settings ) {
	var el = wp.element.createElement;
	var useState = wp.element.useState;
	var useEffect = wp.element.useEffect;
	var __ = wp.i18n.__;
	var sprintf = wp.i18n.sprintf;
	var components = wp.components;
	var decode = wp.htmlEntities.decodeEntities;

	var DEFAULT_ACCENT = 'brand-accent';
	var SECTIONS = [
		{
			slug: 'notes',
			title: __( 'Notes', 'stanza' ),
			text: __( 'Posts in the category with the slug “notes” get a compact layout and do not need a title.', 'stanza' ),
			offHome: __( 'Keep notes off the homepage and out of the main feed', 'stanza' ),
			noEmail: __( 'Don’t email notes to subscribers', 'stanza' ),
		},
		{
			slug: 'reading',
			title: __( 'Reading', 'stanza' ),
			text: __( 'Books are posts in a subcategory of the category with the slug “reading”. The subcategories are Reading now (reading-now), Up next (up-next) and Finished (finished).', 'stanza' ),
			offHome: __( 'Keep Reading posts off the homepage and out of the main feed', 'stanza' ),
			noEmail: __( 'Don’t email Reading posts to subscribers', 'stanza' ),
		},
	];
	var palette = {};
	settings.palette.forEach( function ( color ) {
		palette[ color.slug ] = color;
	} );

	function isCustom( value ) {
		return value.charAt( 0 ) === '#';
	}

	// Matches stanza_category_accent(): saved choice, starter, brand accent.
	function resolve( category, value ) {
		return [ value, settings.starters[ category.slug ] ].find( function ( slug ) {
			return palette[ slug ];
		} ) || DEFAULT_ACCENT;
	}

	function toCss( category, value ) {
		if ( isCustom( value ) ) {
			return value;
		}
		var color = palette[ resolve( category, value ) ];
		return color ? color.css : 'var(--wp--preset--color--' + DEFAULT_ACCENT + ')';
	}

	function toHex( category, value ) {
		if ( isCustom( value ) ) {
			return value;
		}
		var color = palette[ resolve( category, value ) ];
		return color && color.color.length === 7 ? color.color.toLowerCase() : '#f49200';
	}

	function storedValue( category ) {
		return ( category.meta && category.meta.stanza_accent ) || '';
	}

	// A stored color the palette no longer offers shows as the starter color.
	function savedValue( category ) {
		var value = storedValue( category );
		return isCustom( value ) || palette[ value ] ? value : '';
	}

	function fetchCategories( page, found ) {
		return wp.apiFetch( {
			path: '/wp/v2/categories?per_page=100&_fields=id,name,slug,meta&page=' + page,
			parse: false,
		} ).then( function ( response ) {
			return response.json().then( function ( items ) {
				found = found.concat( items.map( function ( item ) {
					return Object.assign( item, { name: decode( item.name ) } );
				} ) );
				return page < Number( response.headers.get( 'X-WP-TotalPages' ) ) ? fetchCategories( page + 1, found ) : found;
			} );
		} );
	}

	function Preview( props ) {
		return el(
			'td',
			{ className: 'stanza-settings__preview taxonomy-category ' + props.mode, 'aria-hidden': true },
			el( 'a', { style: { '--stanza-category-accent': props.color } }, props.name )
		);
	}

	function Row( props ) {
		var category = props.category;
		var value = props.value;
		var starter = palette[ resolve( category, '' ) ];
		var options = [
			{
				value: '',
				label: settings.starters[ category.slug ]
					/* translators: %s: color name. */
					? sprintf( __( 'Starter (%s)', 'stanza' ), starter.name )
					/* translators: %s: color name. */
					: sprintf( __( 'Default (%s)', 'stanza' ), starter ? starter.name : DEFAULT_ACCENT ),
			},
		].concat(
			settings.palette.map( function ( color ) {
				return { value: color.slug, label: color.name };
			} ),
			{ value: 'custom', label: __( 'Custom color…', 'stanza' ) }
		);

		return el(
			'tr',
			null,
			el( 'th', { scope: 'row', 'aria-label': category.name }, category.name, el( 'span', { className: 'stanza-settings__slug' }, category.slug ) ),
			el(
				'td',
				{ className: 'stanza-settings__color' },
				el(
					'div',
					{ className: 'stanza-settings__choice' },
					el( components.SelectControl, {
						/* translators: %s: category name. */
						label: sprintf( __( 'Color for %s', 'stanza' ), category.name ),
						hideLabelFromVision: true,
						__nextHasNoMarginBottom: true,
						__next40pxDefaultSize: true,
						value: isCustom( value ) ? 'custom' : value,
						options: options,
						onChange: function ( next ) {
							props.onChange( next === 'custom' ? toHex( category, value ) : next );
						},
					} ),
					isCustom( value ) && el( components.Dropdown, {
						renderToggle: function ( toggle ) {
							return el( 'button', {
								type: 'button',
								className: 'stanza-settings__swatch',
								style: { background: value },
								'aria-expanded': toggle.isOpen,
								/* translators: %s: category name. */
								'aria-label': sprintf( __( 'Pick a custom color for %s', 'stanza' ), category.name ),
								onClick: toggle.onToggle,
							} );
						},
						renderContent: function () {
							return el( components.ColorPicker, {
								color: value,
								enableAlpha: false,
								onChange: function ( next ) {
									props.onChange( next.toLowerCase() );
								},
							} );
						},
					} )
				)
			),
			el( Preview, { mode: 'is-light', name: category.name, color: toCss( category, value ) } ),
			el( Preview, { mode: 'is-dark', name: category.name, color: toCss( category, value ) } ),
			el(
				'td',
				{ className: 'stanza-settings__reset' },
				el( components.Button, {
					variant: 'tertiary',
					// Stays focusable, so resetting from the keyboard does not lose your place.
					disabled: ! props.canReset,
					accessibleWhenDisabled: true,
					/* translators: %s: category name. */
					'aria-label': sprintf( __( 'Reset %s', 'stanza' ), category.name ),
					onClick: function () {
						props.onChange( '' );
					},
				}, __( 'Reset', 'stanza' ) )
			)
		);
	}

	function Settings() {
		var categoriesState = useState( null );
		var categories = categoriesState[ 0 ];
		var changesState = useState( {} );
		var changes = changesState[ 0 ];
		var searchState = useState( '' );
		var search = searchState[ 0 ];
		var noticeState = useState( null );
		var setNotice = noticeState[ 1 ];
		// Switches that differ from what is saved, by category ID and key.
		var switchesState = useState( {} );
		var switches = switchesState[ 0 ];
		var busyState = useState( false );
		var busy = busyState[ 0 ];

		useEffect( function () {
			fetchCategories( 1, [] ).then( categoriesState[ 1 ], function () {
				categoriesState[ 1 ]( [] );
				setNotice( { status: 'error', text: __( 'The categories could not be loaded. Reload the page to try again.', 'stanza' ) } );
			} );
		}, [] );

		if ( ! categories ) {
			return el( components.Spinner );
		}

		function current( category ) {
			return category.id in changes ? changes[ category.id ] : savedValue( category );
		}

		function savedSwitch( category, key ) {
			return !! ( category.meta && category.meta[ key ] );
		}

		function currentSwitch( category, key ) {
			var id = category.id + key;
			return id in switches ? switches[ id ] : savedSwitch( category, key );
		}

		// The settings to save for a category, or nothing.
		function changedMeta( category ) {
			var meta = {};
			if ( category.id in changes && changes[ category.id ] !== storedValue( category ) ) {
				meta.stanza_accent = changes[ category.id ] || null;
			}
			[ 'stanza_off_home', 'stanza_no_email' ].forEach( function ( key ) {
				if ( currentSwitch( category, key ) !== savedSwitch( category, key ) ) {
					meta[ key ] = currentSwitch( category, key );
				}
			} );
			return meta;
		}

		function save() {
			var pending = categories.filter( function ( category ) {
				return Object.keys( changedMeta( category ) ).length;
			} );
			var saved = {};
			var failed = [];

			busyState[ 1 ]( true );
			setNotice( null );
			pending.reduce( function ( queue, category ) {
				return queue.then( function () {
					return wp.apiFetch( {
						path: '/wp/v2/categories/' + category.id,
						method: 'POST',
						data: { meta: changedMeta( category ) },
					} ).then( function ( response ) {
						saved[ category.id ] = response.meta;
					}, function ( error ) {
						failed.push( { category: category, message: error.message } );
					} );
				} );
			}, Promise.resolve() ).then( function () {
				categoriesState[ 1 ]( categories.map( function ( category ) {
					return saved[ category.id ] ? Object.assign( {}, category, { meta: saved[ category.id ] } ) : category;
				} ) );
				// Keep what failed, and anything changed while saving.
				changesState[ 1 ]( function ( latest ) {
					var left = Object.assign( {}, latest );
					Object.keys( saved ).forEach( function ( id ) {
						if ( left[ id ] === changes[ id ] ) {
							delete left[ id ];
						}
					} );
					return left;
				} );
				switchesState[ 1 ]( function ( latest ) {
					var left = Object.assign( {}, latest );
					Object.keys( saved ).forEach( function ( id ) {
						[ 'stanza_off_home', 'stanza_no_email' ].forEach( function ( key ) {
							if ( left[ id + key ] === switches[ id + key ] ) {
								delete left[ id + key ];
							}
						} );
					} );
					return left;
				} );
				setNotice( failed.length ? {
					status: 'error',
					text: sprintf(
						/* translators: 1: category names. 2: error message. */
						__( 'These categories were not saved: %1$s. %2$s', 'stanza' ),
						failed.map( function ( item ) {
							return item.category.name;
						} ).join( ', ' ),
						failed[ 0 ].message || ''
					),
				} : {
					status: 'success',
					text: __( 'Changes saved. If your site uses a page cache, clear it to see them.', 'stanza' ),
				} );
				busyState[ 1 ]( false );
			} );
		}

		var needle = search.trim().toLowerCase();
		var shown = categories.filter( function ( category ) {
			return ( category.name + ' ' + category.slug ).toLowerCase().indexOf( needle ) !== -1;
		} );

		return el(
			'div',
			null,
			el( 'h2', null, __( 'Category colors', 'stanza' ) ),
			el( 'p', null, __( 'Each category label is filled with its color, and looks the same in light and dark mode. Stanza picks white or dark text, whichever is easier to read.', 'stanza' ) ),
			el( 'h3', null, __( 'Add your own color', 'stanza' ) ),
			el( 'ul', { className: 'stanza-settings__help' },
				el( 'li', null, __( 'For one category: choose “Custom color…” in its list, then use the round swatch to pick a color.', 'stanza' ) ),
				el( 'li', null, wp.element.createInterpolateElement(
					__( 'To reuse a color by name: <a>Edit the palette</a> in the Site Editor. Under Custom, add a color, name it and save, then reload this page. It will be in every list below, as long as it is fully opaque.', 'stanza' ),
					{ a: el( 'a', { href: settings.paletteUrl } ) }
				) ),
				el( 'li', null, wp.element.createInterpolateElement(
					__( 'The names on the labels are your category names. <a>Manage categories</a> to add or rename them.', 'stanza' ),
					{ a: el( 'a', { href: settings.categoriesUrl } ) }
				) )
			),
			el( 'div', { className: 'stanza-settings__search' }, el( components.SearchControl, {
				label: __( 'Search categories', 'stanza' ),
				placeholder: __( 'Search categories', 'stanza' ),
				__nextHasNoMarginBottom: true,
				value: search,
				onChange: searchState[ 1 ],
			} ) ),
			shown.length ? el(
				'table',
				null,
				el( 'thead', null, el(
					'tr',
					null,
					el( 'th', { scope: 'col' }, __( 'Category', 'stanza' ) ),
					el( 'th', { scope: 'col' }, __( 'Color', 'stanza' ) ),
					el( 'th', { scope: 'col' }, __( 'On light', 'stanza' ) ),
					el( 'th', { scope: 'col' }, __( 'On dark', 'stanza' ) ),
					el( 'td' )
				) ),
				el( 'tbody', null, shown.map( function ( category ) {
					return el( Row, {
						key: category.id,
						category: category,
						value: current( category ),
						canReset: !! ( category.id in changes ? changes[ category.id ] : storedValue( category ) ),
						onChange: function ( value ) {
							var next = Object.assign( {}, changes );
							next[ category.id ] = value;
							changesState[ 1 ]( next );
						},
					} );
				} ) )
			) : el( 'p', null, __( 'No categories found.', 'stanza' ) ),
			SECTIONS.map( function ( section ) {
				var category = categories.find( function ( item ) {
					return item.slug === section.slug;
				} );
				function toggle( key, label, help ) {
					return el( components.ToggleControl, {
						label: label,
						help: help,
						__nextHasNoMarginBottom: true,
						checked: currentSwitch( category, key ),
						onChange: function ( value ) {
							var next = Object.assign( {}, switches );
							next[ category.id + key ] = value;
							switchesState[ 1 ]( next );
						},
					} );
				}
				return el(
					'div',
					{ key: section.slug, className: 'stanza-settings__section' },
					el( 'h2', null, section.title ),
					el( 'p', null, section.text ),
					category ? el(
						wp.element.Fragment,
						null,
						toggle( 'stanza_off_home', section.offHome, __( 'They stay on their own page, which has its own feed.', 'stanza' ) ),
						toggle( 'stanza_no_email', section.noEmail, __( 'For newsletters sent by Jetpack. Other newsletter plugins have their own settings.', 'stanza' ) )
					) : el( 'p', null, __( 'Add that category to start using this.', 'stanza' ) )
				);
			} ),
			el(
				'div',
				{ className: 'stanza-settings__actions' },
				el( components.Button, { variant: 'primary', isBusy: busy, onClick: busy ? undefined : save }, __( 'Save changes', 'stanza' ) ),
				el( components.Button, {
					variant: 'secondary',
					onClick: function () {
						changesState[ 1 ]( categories.reduce( function ( next, category ) {
							next[ category.id ] = '';
							return next;
						}, {} ) );
						setNotice( { status: 'info', text: __( 'Every category is back to its starter color. Save changes to keep this.', 'stanza' ) } );
					},
				}, __( 'Reset all to starter colors', 'stanza' ) ),
				noticeState[ 0 ] && el( components.Notice, {
					status: noticeState[ 0 ].status,
					onRemove: function () {
						setNotice( null );
					},
				}, noticeState[ 0 ].text )
			)
		);
	}

	wp.element.createRoot( document.getElementById( 'stanza-settings' ) ).render( el( Settings ) );
} )( window.wp, window.stanzaSettings );
