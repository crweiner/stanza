<?php
/**
 * Two switches a category can have: stay off the homepage, and stay out of
 * Jetpack newsletters. Both also cover its subcategories. Appearance > Stanza
 * offers them for Notes and Reading.
 *
 * @package Stanza
 */

defined( 'ABSPATH' ) || exit;

function stanza_register_category_switches() {
	$switches = array(
		'stanza_off_home' => __( 'Keep posts off the homepage and out of the main feed.', 'stanza' ),
		'stanza_no_email' => __( 'Do not email posts to Jetpack subscribers.', 'stanza' ),
	);
	foreach ( $switches as $key => $description ) {
		register_term_meta(
			'category',
			$key,
			array(
				'type'          => 'boolean',
				'description'   => $description,
				'single'        => true,
				'auth_callback' => static function () {
					return current_user_can( 'edit_theme_options' );
				},
				'show_in_rest'  => true,
			)
		);
	}
}
add_action( 'init', 'stanza_register_category_switches' );

/**
 * Categories with a switch turned on, and their subcategories.
 *
 * @param string $key Switch.
 * @return int[]
 */
function stanza_switched_categories( $key ) {
	$ids = get_terms(
		array(
			'taxonomy'   => 'category',
			'hide_empty' => false,
			'fields'     => 'ids',
			'meta_key'   => $key, // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key
			'meta_value' => '1', // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_value
		)
	);
	foreach ( $ids as $id ) {
		$ids = array_merge( $ids, get_term_children( $id, 'category' ) );
	}
	return array_unique( $ids );
}

// The main query: the list of latest posts, and the main feed.
function stanza_off_home_main_query( $query ) {
	// WordPress does not count the main feed as home.
	$main_feed = $query->is_feed() && ! $query->is_comment_feed() && ! $query->is_archive() && ! $query->is_search() && ! $query->is_singular();
	if ( is_admin() || ! $query->is_main_query() || ! ( $query->is_home() || $main_feed ) ) {
		return;
	}
	$off = stanza_switched_categories( 'stanza_off_home' );
	if ( $off ) {
		$query->set( 'category__not_in', array_merge( (array) $query->get( 'category__not_in' ), $off ) );
	}
}
add_action( 'pre_get_posts', 'stanza_off_home_main_query' );

// Post lists on the homepage with a query of their own, unless they pick
// categories or tags themselves.
function stanza_off_home_query_loop( $query ) {
	if ( ( is_home() || is_front_page() ) && empty( $query['tax_query'] ) && empty( $query['category_name'] ) ) {
		$off = stanza_switched_categories( 'stanza_off_home' );
		if ( $off ) {
			$query['category__not_in'] = $off;
		}
	}
	return $query;
}
add_filter( 'query_loop_block_query_vars', 'stanza_off_home_query_loop', 20 );

// Jetpack reads this when a post is published, after its categories are saved.
function stanza_no_email_categories( $categories ) {
	return array_merge( (array) $categories, stanza_switched_categories( 'stanza_no_email' ) );
}
add_filter( 'jetpack_subscriptions_exclude_these_categories', 'stanza_no_email_categories' );
