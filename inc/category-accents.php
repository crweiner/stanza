<?php
/**
 * Category accents: which color each category label uses, and the CSS and
 * classes that apply it. The label itself is styled in
 * assets/css/blocks/core-post-terms.css.
 *
 * @package Stanza
 */

defined( 'ABSPATH' ) || exit;

/**
 * Starter colors, as category slug => palette slug. Categories not listed use
 * the brand accent.
 *
 * @return string[]
 */
function stanza_category_starter_accents() {
	/**
	 * Filters the starter colors for category labels.
	 *
	 * @param string[] $accents Category slug => theme.json palette slug.
	 */
	$accents = apply_filters(
		'stanza_category_accents',
		array(
			'members'     => 'tag-clay',
			'reading'     => 'tag-mustard',
			'reading-now' => 'tag-mustard',
			'up-next'     => 'tag-mustard',
			'finished'    => 'tag-mustard',
			'projects'    => 'tag-sage',
			'photography' => 'tag-petrol',
			'notes'       => 'tag-plum',
		)
	);
	// WordPress stores non-Latin slugs percent-encoded.
	return array_combine( array_map( 'sanitize_title', array_keys( $accents ) ), $accents );
}

/**
 * Palette colors a label can use: those with one fixed value. Colors that
 * change between light and dark mode, or are semi-transparent, are left out.
 *
 * @return array[] Palette slug => array with 'name', 'slug', 'color' and 'css',
 *                 the variable WordPress prints for it.
 */
function stanza_fixed_palette_colors() {
	$colors   = array();
	$settings = wp_get_global_settings( array( 'color' ) );
	if ( empty( $settings['defaultPalette'] ) ) {
		unset( $settings['palette']['default'] );
	}
	foreach ( $settings['palette'] as $palette ) {
		foreach ( (array) $palette as $color ) {
			if ( isset( $color['slug'], $color['color'] ) && preg_match( '/^[\w-]+$/D', $color['slug'] ) && sanitize_hex_color( $color['color'] ) ) {
				$color['css'] = 'var(--wp--preset--color--' . _wp_to_kebab_case( $color['slug'] ) . ')';

				$colors[ $color['slug'] ] = $color;
			}
		}
	}
	return $colors;
}

/**
 * The accent color for a category, as a CSS value. Order: the color saved on
 * the category, then its starter color, then the brand accent.
 *
 * @param WP_Term $term Category.
 * @return string
 */
function stanza_category_accent( $term ) {
	$palette = stanza_fixed_palette_colors();
	$starter = stanza_category_starter_accents();
	$saved   = (string) get_term_meta( $term->term_id, 'stanza_accent', true );

	if ( preg_match( '/^#[0-9a-f]{6}$/D', $saved ) ) {
		return $saved;
	}
	foreach ( array( $saved, isset( $starter[ $term->slug ] ) ? $starter[ $term->slug ] : '' ) as $slug ) {
		if ( isset( $palette[ $slug ] ) ) {
			return $palette[ $slug ]['css'];
		}
	}
	return 'var(--wp--preset--color--brand-accent)';
}

/**
 * Store the choice on the category, so it survives a rename. The value is a
 * palette slug or a six-digit hex color; no value means the starter color.
 */
function stanza_register_category_accent_meta() {
	register_term_meta(
		'category',
		'stanza_accent',
		array(
			'type'          => 'string',
			'description'   => __( 'Stanza label color: a palette slug or a hex color.', 'stanza' ),
			'single'        => true,
			'auth_callback' => static function () {
				return current_user_can( 'edit_theme_options' );
			},
			'show_in_rest'  => array(
				'schema' => array(
					'type'    => 'string',
					'pattern' => '^(#[0-9a-f]{6}|[A-Za-z0-9_-]*)$',
				),
			),
		)
	);
}
add_action( 'init', 'stanza_register_category_accent_meta' );

/**
 * Remember which category each link belongs to. The term_links-category filter
 * only receives HTML, and a URL alone cannot identify a child category or
 * survive a custom category base.
 *
 * @param string       $url      Term URL.
 * @param WP_Term|null $term     Term, when recording.
 * @param string       $taxonomy Taxonomy, when recording.
 * @return string|WP_Term|null The URL when recording; otherwise the term for that URL.
 */
function stanza_category_for_url( $url, $term = null, $taxonomy = '' ) {
	static $terms = array();
	if ( null === $term ) {
		return isset( $terms[ $url ] ) ? $terms[ $url ] : null;
	}
	if ( 'category' === $taxonomy ) {
		$terms[ esc_url( $url ) ] = $term;
	}
	return $url;
}
add_filter( 'term_link', 'stanza_category_for_url', PHP_INT_MAX, 3 );

/**
 * Add stanza-term-{id}, used by the generated rules, and
 * stanza-category-{slug}, for custom CSS, to category links.
 */
function stanza_category_link_classes( $links ) {
	foreach ( $links as &$link ) {
		if ( ! preg_match( '/href="([^"]*)"/', $link, $m ) ) {
			continue;
		}
		$term = stanza_category_for_url( $m[1] );
		if ( $term ) {
			$class = 'stanza-category-' . sanitize_html_class( $term->slug ) . ' stanza-term-' . $term->term_id;
			$link  = str_replace( '<a ', '<a class="' . esc_attr( $class ) . '" ', $link );
		}
	}
	return $links;
}
add_filter( 'term_links-category', 'stanza_category_link_classes' );

/**
 * Print one rule per category that has a starter or saved color. Attached to
 * the Post Terms block stylesheet, so pages without labels print nothing.
 */
function stanza_category_accent_styles() {
	$handle = 'stanza-core-post-terms';
	if ( ! wp_style_is( $handle, 'registered' ) ) {
		return;
	}

	$query = array( 'taxonomy' => 'category', 'hide_empty' => false );
	// The empty slug keeps an empty starter map from matching every category.
	$terms = array_merge(
		get_terms( $query + array( 'slug' => array_merge( array( '' ), array_keys( stanza_category_starter_accents() ) ) ) ),
		get_terms( $query + array( 'meta_key' => 'stanza_accent' ) ) // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key
	);

	$css = '';
	foreach ( array_column( $terms, null, 'term_id' ) as $id => $term ) {
		// "body a" outranks a default set on `.taxonomy-category a` in custom CSS,
		// but not a color set on `.taxonomy-category .stanza-category-{slug}`.
		// The editor renders links itself, without this theme's classes.
		$selector = is_admin()
			? 'body :where(.taxonomy-category) a[href="' . esc_url_raw( get_term_link( $term ) ) . '"]'
			: "body a.stanza-term-{$id}";
		$css     .= $selector . '{--stanza-category-accent:' . stanza_category_accent( $term ) . '}';
	}
	wp_add_inline_style( $handle, $css );
}
add_action( 'enqueue_block_assets', 'stanza_category_accent_styles', 20 );
