<?php
/** Render the real block template with public navigation content for browser checks. */
define( 'ABSPATH', __DIR__ );
function get_block_wrapper_attributes( $attributes ) {
	return 'class="' . htmlspecialchars( $attributes['class'], ENT_QUOTES ) . ' wp-block-stanza-nav-drawer"';
}
function wp_unique_id( $prefix ) {
	return $prefix . 'browser-check';
}
function esc_attr( $value ) {
	return htmlspecialchars( $value, ENT_QUOTES );
}
function esc_attr_e( $value, $domain ) {
	echo esc_attr( $value );
}
$content = stream_get_contents( STDIN );
require $argv[1];
