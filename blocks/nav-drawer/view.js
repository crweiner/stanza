import { store, getContext, getElement } from '@wordpress/interactivity';

const FOCUSABLE =
	'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])';

function rootOf( el ) {
	return el.closest( '[data-wp-interactive="stanza/navDrawer"]' );
}

function isFocusable( el ) {
	return (
		el.tabIndex >= 0 &&
		! el.matches( ':disabled' ) &&
		! el.closest( '[inert]' ) &&
		el.getClientRects().length > 0 &&
		getComputedStyle( el ).visibility === 'visible'
	);
}

const { actions } = store( 'stanza/navDrawer', {
	actions: {
		open() {
			getContext().open = true;
		},
		close() {
			getContext().open = false;
		},
		onOverlayClick( event ) {
			if ( event.target.closest( 'a' ) ) {
				actions.close();
			}
		},
		onKeydown( event ) {
			const ctx = getContext();
			if ( ! ctx.open ) {
				return;
			}
			if ( 'Escape' === event.key ) {
				event.preventDefault();
				actions.close();
				return;
			}
			if ( 'Tab' !== event.key ) {
				return;
			}
			const overlay = rootOf( getElement().ref ).querySelector(
				'.stanza-nav-drawer__overlay'
			);
			const items = Array.from( overlay.querySelectorAll( FOCUSABLE ) ).filter(
				isFocusable
			);
			if ( ! items.length ) {
				return;
			}
			const first = items[ 0 ];
			const last = items[ items.length - 1 ];
			const outside = ! items.includes( document.activeElement );
			if ( event.shiftKey && ( document.activeElement === first || outside ) ) {
				event.preventDefault();
				last.focus();
			} else if ( ! event.shiftKey && ( document.activeElement === last || outside ) ) {
				event.preventDefault();
				first.focus();
			}
		},
	},
	callbacks: {
		lockScroll() {
			const ctx = getContext();
			if ( ! ctx.open ) {
				return;
			}
			const root = getElement().ref;
			const overlay = root.querySelector( '.stanza-nav-drawer__overlay' );
			const desktop = window.matchMedia( '(min-width: 768px)' );
			if ( desktop.matches ) {
				ctx.open = false;
				return;
			}
			const onDesktop = () => {
				if ( desktop.matches ) {
					ctx.open = false;
				}
			};
			desktop.addEventListener( 'change', onDesktop );

			const overflow = [ 'overflow-x', 'overflow-y' ].map( property => ( {
				property,
				value: document.body.style.getPropertyValue( property ),
				priority: document.body.style.getPropertyPriority( property ),
			} ) );
			document.body.style.setProperty( 'overflow', 'hidden' );

			const background = [];
			for ( let branch = overlay; branch.parentElement; branch = branch.parentElement ) {
				for ( const sibling of branch.parentElement.children ) {
					if ( sibling !== branch ) {
						background.push( [ sibling, sibling.getAttribute( 'inert' ) ] );
						sibling.inert = true;
					}
				}
				if ( branch.parentElement === document.body ) {
					break;
				}
			}

			// Watch callbacks run after the bindings have made the overlay non-inert.
			const frame = requestAnimationFrame( () => {
				if ( ctx.open ) {
					overlay.querySelector( '.stanza-nav-drawer__close' ).focus( { preventScroll: true } );
				}
			} );

			return () => {
				cancelAnimationFrame( frame );
				desktop.removeEventListener( 'change', onDesktop );
				document.body.style.removeProperty( 'overflow' );
				for ( const { property, value, priority } of overflow ) {
					if ( value ) {
						document.body.style.setProperty( property, value, priority );
					}
				}
				for ( const [ el, inert ] of background ) {
					if ( inert === null ) {
						el.removeAttribute( 'inert' );
					} else {
						el.setAttribute( 'inert', inert );
					}
				}
				const toggle = root.querySelector( '.stanza-nav-drawer__toggle' );
				const header = root.closest( 'header' );
				const destination = isFocusable( toggle ) ? toggle :
					header && Array.from( header.querySelectorAll( FOCUSABLE ) ).find( isFocusable );
				if ( destination ) {
					destination.focus( { preventScroll: true } );
				}
			};
		},
	},
} );
