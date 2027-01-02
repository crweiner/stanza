<?php
/**
 * Checks which posts Jetpack is told not to email, against a local WordPress
 * with Stanza active. Jetpack is not needed.
 *
 * STANZA_TEST_WP_LOAD=/path/to/wp-load.php php tests/newsletter-exclusion.php
 *
 * Creates its own categories and posts, and removes them when it finishes.
 */
define( 'WP_DISABLE_FATAL_ERROR_HANDLER', true );
require getenv( 'STANZA_TEST_WP_LOAD' );
ini_set( 'display_errors', '1' );
if ( 'local' !== wp_get_environment_type() ) {
	throw new RuntimeException( 'This check requires a local environment.' );
}
$parent = wp_insert_term( 'Stanza test parent', 'category' )['term_id'];
$child  = wp_insert_term( 'Stanza test child', 'category', array( 'parent' => $parent ) )['term_id'];
$other  = wp_insert_term( 'Stanza test other', 'category' )['term_id'];
$posts  = array();
foreach ( compact( 'parent', 'child', 'other' ) as $name => $id ) {
	$posts[ $name ] = wp_insert_post( array( 'post_title' => $name, 'post_status' => 'publish', 'post_category' => array( $id ) ) );
}
// The same test as Jetpack's should_email_post_to_subscribers().
$emailed = static function () use ( $posts ) {
	$excluded = apply_filters( 'jetpack_subscriptions_exclude_these_categories', array() );
	return array_keys( array_filter( $posts, static fn( $id ) => empty( $excluded ) || ! in_category( $excluded, $id ) ) );
};
$failed = 0;
$check  = static function ( $name, $expected, $actual ) use ( &$failed ) {
	$ok      = $expected === $actual;
	$failed += $ok ? 0 : 1;
	echo ( $ok ? 'PASS ' : 'FAIL ' ) . $name . ( $ok ? '' : ' ' . wp_json_encode( $actual ) ) . "\n";
};
$check( 'every post is emailed by default', array( 'parent', 'child', 'other' ), $emailed() );
update_term_meta( $parent, 'stanza_no_email', true );
$check( 'the setting covers a category and its subcategories', array( 'other' ), $emailed() );
update_term_meta( $parent, 'stanza_no_email', false );
$check( 'turning it off emails them again', array( 'parent', 'child', 'other' ), $emailed() );

array_map( static fn( $id ) => wp_delete_post( $id, true ), $posts );
foreach ( array( $child, $parent, $other ) as $id ) {
	wp_delete_term( $id, 'category' );
}
exit( $failed ? 1 : 0 );
