<?php
/** Exercise featured-image rendering in a disposable local WordPress restore. */
$bootstrap = getenv( 'STANZA_TEST_WP_LOAD' );
if ( ! $bootstrap ) {
	throw new RuntimeException( 'Set STANZA_TEST_WP_LOAD to the disposable restore wp-load.php.' );
}
define( 'WP_DISABLE_FATAL_ERROR_HANDLER', true );
require $bootstrap;
ini_set( 'display_errors', '1' );
if ( 'local' !== wp_get_environment_type() ) {
	throw new RuntimeException( 'This check requires the local recovery environment.' );
}
foreach ( array( 25 => true, 26 => true, 29 => false ) as $post_id => $limited ) {
	$parsed = parse_blocks( '<!-- wp:post-featured-image {"aspectRatio":"16/9"} /-->' );
	$block = new WP_Block( $parsed[0], array( 'postId' => $post_id, 'postType' => 'post' ) );
	$html = $block->render();
	if ( ( false !== strpos( $html, 'is-source-limited' ) ) !== $limited ) {
		throw new RuntimeException( 'Unexpected image framing for post ' . $post_id );
	}
	if ( $limited && false === strpos( $html, '--stanza-image-source-width:' ) ) {
		throw new RuntimeException( 'The frame lacks the real source width.' );
	}
	// Without an explicit ratio, lazy images (sizes="auto") stretch to 1500px tall.
	if ( $limited && false === strpos( $html, '--stanza-image-source-ratio:' ) ) {
		throw new RuntimeException( 'The frame lacks the real source ratio.' );
	}
	if ( $limited && ( false === strpos( $html, 'has-frame-ratio' ) || false === strpos( $html, '--stanza-frame-ratio:16/9' ) ) ) {
		throw new RuntimeException( 'The frame lost the block aspect ratio.' );
	}
	echo 'PASS featured image ' . $post_id . PHP_EOL;
}
