<?php
/**
 * Reading: books are ordinary posts in one of three subcategories of the
 * category with the slug `reading`, which say where you are with them.
 * Title, cover, blurb and author are the post's title, featured image, content
 * and tag. Format and link are custom fields, edited in the Book details panel.
 *
 * @package Stanza
 */

defined( 'ABSPATH' ) || exit;

/**
 * @return int[] IDs of the status categories that exist.
 */
function stanza_book_statuses() {
	$reading = get_category_by_slug( 'reading' );
	return $reading ? get_terms(
		array(
			'taxonomy'   => 'category',
			'hide_empty' => false,
			'fields'     => 'ids',
			'parent'     => $reading->term_id,
			'slug'       => array( 'reading-now', 'up-next', 'finished' ),
		)
	) : array();
}

function stanza_book_formats() {
	return array(
		'audiobook' => __( 'Audiobook', 'stanza' ),
		'ebook'     => __( 'Ebook', 'stanza' ),
		'print'     => __( 'Printed book', 'stanza' ),
	);
}

function stanza_register_book_fields() {
	$field = array(
		'type'          => 'string',
		'single'        => true,
		'default'       => '',
		'auth_callback' => static function ( $allowed, $key, $post_id ) {
			return current_user_can( 'edit_post', $post_id );
		},
	);

	register_post_meta(
		'post',
		'stanza_book_format',
		$field + array(
			'description'  => __( 'Book format.', 'stanza' ),
			'show_in_rest' => array( 'schema' => array( 'enum' => array_merge( array( '' ), array_keys( stanza_book_formats() ) ) ) ),
		)
	);
	register_post_meta(
		'post',
		'stanza_book_url',
		$field + array(
			'description'       => __( 'Where to find the book.', 'stanza' ),
			'show_in_rest'      => true,
			'sanitize_callback' => static function ( $url ) {
				return sanitize_url( $url, array( 'http', 'https' ) );
			},
		)
	);

	// Fills the paragraph in the templates that shows both fields.
	register_block_bindings_source(
		'stanza/book',
		array(
			'label'              => __( 'Book format and link', 'stanza' ),
			'uses_context'       => array( 'postId' ),
			'get_value_callback' => static function ( $args, $block ) {
				$post_id = $block->context['postId'];
				$formats = stanza_book_formats();
				$format  = get_post_meta( $post_id, 'stanza_book_format', true );
				$url     = get_post_meta( $post_id, 'stanza_book_url', true );
				$text    = __( 'Find this book', 'stanza' );
				return implode(
					' · ',
					array_filter(
						array(
							isset( $formats[ $format ] ) ? esc_html( $formats[ $format ] ) : '',
							$url ? sprintf( '<a href="%s" aria-label="%s">%s</a>', esc_url( $url ), esc_attr( $text . ': ' . wp_strip_all_tags( get_the_title( $post_id ) ) ), esc_html( $text ) ) : '',
						)
					)
				);
			},
		)
	);
}
add_action( 'init', 'stanza_register_book_fields' );

/**
 * The Book details panel in the post editor.
 */
function stanza_book_editor_assets() {
	$reading = get_category_by_slug( 'reading' );
	if ( ! $reading || 'post' !== get_current_screen()->post_type ) {
		return;
	}
	wp_enqueue_script( 'stanza-book-details', get_theme_file_uri( 'assets/admin/book-details.js' ), array( 'wp-components', 'wp-core-data', 'wp-data', 'wp-editor', 'wp-element', 'wp-i18n', 'wp-plugins' ), wp_get_theme( get_template() )->get( 'Version' ), true );
	wp_add_inline_script(
		'stanza-book-details',
		'window.stanzaBooks = ' . wp_json_encode(
			array(
				'categories' => array_merge( array( $reading->term_id ), get_term_children( $reading->term_id, 'category' ) ),
				'formats'    => stanza_book_formats(),
			),
			JSON_HEX_TAG
		) . ';',
		'before'
	);
	wp_set_script_translations( 'stanza-book-details', 'stanza' );
}
add_action( 'enqueue_block_editor_assets', 'stanza_book_editor_assets' );

/**
 * Use the Book template for posts with a status, unless the post has a template
 * of its own. Other posts in Reading keep the normal layout.
 */
function stanza_book_template( $templates ) {
	$at       = array_search( 'single-post.php', $templates, true );
	$statuses = stanza_book_statuses();
	if ( false !== $at && $statuses && in_category( $statuses, get_queried_object_id() ) ) {
		array_splice( $templates, $at, 0, 'single-book.php' );
	}
	return $templates;
}
add_filter( 'single_template_hierarchy', 'stanza_book_template' );

/**
 * The Reading page lists each status by itself, so its main list holds only the
 * posts without one. The feed keeps everything.
 */
function stanza_reading_main_query( $query ) {
	if ( ! is_admin() && $query->is_main_query() && $query->is_category( 'reading' ) && ! $query->is_feed() ) {
		$query->set( 'category__not_in', array_merge( (array) $query->get( 'category__not_in' ), stanza_book_statuses() ) );
	}
}
add_action( 'pre_get_posts', 'stanza_reading_main_query' );

// Leave out a section of the Reading page that has no posts.
function stanza_hide_empty_book_section( $html, $block ) {
	$is_section = isset( $block['attrs']['className'] ) && 'stanza-book-section' === $block['attrs']['className'];
	return $is_section && ! str_contains( $html, 'stanza-book ' ) && ! str_contains( $html, 'stanza-book"' ) ? '' : $html;
}
add_filter( 'render_block_core/group', 'stanza_hide_empty_book_section', 10, 2 );
