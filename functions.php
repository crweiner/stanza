<?php
/**
 * Stanza v2 functions and definitions.
 *
 * CANONICAL SOURCE — copy verbatim into the theme root.
 * Everything styling-related here is either:
 *   (a) a block style variation registration, or
 *   (b) a per-block stylesheet enqueue (wp_enqueue_block_style → inlined on demand), or
 *   (c) a behavior filter ported from v1 (data/markup, not style).
 * There is NO global stylesheet enqueue beyond style.css (theme header + reported utilities).
 *
 * @package Stanza
 */

defined( 'ABSPATH' ) || exit;

require get_parent_theme_file_path( 'inc/category-accents.php' );
require get_parent_theme_file_path( 'inc/admin-page.php' );
require get_parent_theme_file_path( 'inc/category-switches.php' );
require get_parent_theme_file_path( 'inc/notes.php' );
require get_parent_theme_file_path( 'inc/reading.php' );

// ─────────────────────────────────────────────────────────────────────────────
// Theme supports
// ─────────────────────────────────────────────────────────────────────────────

if ( ! function_exists( 'stanza_setup' ) ) :
	function stanza_setup() {
		add_theme_support( 'wp-block-styles' );
		add_theme_support( 'editor-styles' );
		add_theme_support( 'post-thumbnails' );
		add_theme_support( 'responsive-embeds' );
		add_theme_support( 'html5', array( 'comment-list', 'comment-form', 'search-form', 'gallery', 'caption', 'style', 'script' ) );
	}
endif;
add_action( 'after_setup_theme', 'stanza_setup' );

// ─────────────────────────────────────────────────────────────────────────────
// Theme stylesheet (header + the few reported utilities only).
// ─────────────────────────────────────────────────────────────────────────────

function stanza_styles() {
	wp_enqueue_style( 'stanza-style', get_stylesheet_uri(), array(), wp_get_theme()->get( 'Version' ) );
}
add_action( 'wp_enqueue_scripts', 'stanza_styles' );

// ─────────────────────────────────────────────────────────────────────────────
// Per-block stylesheets — one file per block type, inlined only when the block
// renders. NEVER add a monolithic stylesheet here.
// ─────────────────────────────────────────────────────────────────────────────

function stanza_block_style_sheet( $block, $path ) {
	wp_enqueue_block_style(
		$block,
		array(
			'handle' => 'stanza-' . str_replace( '/', '-', $block ),
			'src'    => get_theme_file_uri( $path ),
			'path'   => get_theme_file_path( $path ),
			'ver'    => wp_get_theme()->get( 'Version' ),
		)
	);
}

function stanza_block_styles() {
	stanza_block_style_sheet( 'core/navigation', 'assets/css/blocks/core-navigation.css' );
	stanza_block_style_sheet( 'core/post-terms', 'assets/css/blocks/core-post-terms.css' );
	stanza_block_style_sheet( 'core/group', 'assets/css/blocks/core-group.css' );
	stanza_block_style_sheet( 'core/post-content', 'assets/css/blocks/core-post-content.css' );
	stanza_block_style_sheet( 'core/calendar', 'assets/css/blocks/core-calendar.css' );
	stanza_block_style_sheet( 'core/quote', 'assets/css/blocks/core-quote.css' );
	stanza_block_style_sheet( 'core/table', 'assets/css/blocks/core-table.css' );
	stanza_block_style_sheet( 'core/search', 'assets/css/blocks/core-search.css' );
	stanza_block_style_sheet( 'core/post-comments-form', 'assets/css/blocks/core-post-comments-form.css' );
	stanza_block_style_sheet( 'core/post-title', 'assets/css/blocks/core-post-title.css' );
	stanza_block_style_sheet( 'core/post-featured-image', 'assets/css/blocks/core-post-featured-image.css' );
	stanza_block_style_sheet( 'core/loginout', 'assets/css/blocks/core-loginout.css' );
	stanza_block_style_sheet( 'core/paragraph', 'assets/css/blocks/core-paragraph.css' );
	stanza_block_style_sheet( 'jetpack/like', 'assets/css/blocks/jetpack-like.css' );
}
add_action( 'init', 'stanza_block_styles' );

function stanza_frame_small_featured_images( $content, $parsed_block, $instance ) {
	$post_id = isset( $instance->context['postId'] ) ? $instance->context['postId'] : 0;
	$metadata = wp_get_attachment_metadata( get_post_thumbnail_id( $post_id ) );
	$width = isset( $metadata['width'] ) ? (int) $metadata['width'] : 0;
	$height = isset( $metadata['height'] ) ? (int) $metadata['height'] : 0;
	if ( ! $width || ! $height || $width > 512 ) {
		return $content;
	}
	$html = new WP_HTML_Tag_Processor( $content );
	if ( $html->next_tag( 'FIGURE' ) ) {
		$html->add_class( 'is-source-limited' );
		$vars = '--stanza-image-source-width:' . $width . 'px;--stanza-image-source-ratio:' . round( $width / $height, 4 );
		// Lazy images get sizes="auto", which applies size containment and
		// erases their intrinsic ratio; the frame keeps the block's ratio.
		$ratio = isset( $parsed_block['attrs']['aspectRatio'] ) ? (string) $parsed_block['attrs']['aspectRatio'] : '';
		if ( preg_match( '#^\d+(\.\d+)?(\s*/\s*\d+(\.\d+)?)?$#', $ratio ) ) {
			$html->add_class( 'has-frame-ratio' );
			$vars .= ';--stanza-frame-ratio:' . $ratio;
		}
		$style = rtrim( (string) $html->get_attribute( 'style' ), ';' );
		$html->set_attribute( 'style', ltrim( $style . ';' . $vars, ';' ) );
	}
	return $html->get_updated_html();
}
add_filter( 'render_block_core/post-featured-image', 'stanza_frame_small_featured_images', 10, 3 );

// ─────────────────────────────────────────────────────────────────────────────
// Block style variations. CSS for each lives in the matching per-block file.
// ─────────────────────────────────────────────────────────────────────────────

function stanza_register_block_styles() {
	// Feed card: image-right two-column card (feed-classic pattern).
	register_block_style( 'core/group', array(
		'name'  => 'card-classic',
		'label' => __( 'Classic card', 'stanza' ),
	) );

	// Project card: surface panel, accent top border, hover lift.
	register_block_style( 'core/group', array(
		'name'  => 'project-card',
		'label' => __( 'Project card', 'stanza' ),
	) );

	// Kicker: small accent pill label (projects index, style guide).
	register_block_style( 'core/paragraph', array(
		'name'  => 'kicker',
		'label' => __( 'Kicker', 'stanza' ),
	) );

	// Secondary button: colors are in theme.json, but WordPress only outputs
	// them for a registered style. Core registers "outline" itself.
	register_block_style( 'core/button', array(
		'name'  => 'secondary',
		'label' => __( 'Secondary', 'stanza' ),
	) );

	// Search: pill input + embedded button.
	register_block_style( 'core/search', array(
		'name'  => 'pill',
		'label' => __( 'Pill', 'stanza' ),
	) );
}
add_action( 'init', 'stanza_register_block_styles' );

// `[stanza_year]` in a paragraph becomes the current year, in the site's
// timezone. Not a shortcode: WordPress does not run those in template parts.
add_filter( 'render_block_core/paragraph', fn( $html ) => str_replace( '[stanza_year]', wp_date( 'Y' ), $html ) );

// ─────────────────────────────────────────────────────────────────────────────
// Custom blocks (build-less; block.json + render.php + Interactivity API).
// ─────────────────────────────────────────────────────────────────────────────

function stanza_register_blocks() {
	foreach ( array( 'color-mode-toggle', 'subscribe-form', 'parallax-card', 'nav-drawer' ) as $block ) {
		register_block_type( get_theme_file_path( "blocks/{$block}" ) );
	}
}
add_action( 'init', 'stanza_register_blocks' );

// ─────────────────────────────────────────────────────────────────────────────
// Color mode pre-paint bootstrap. Pairs with blocks/color-mode-toggle and the
// light-dark() palette in theme.json. No classes, no variable rewriting —
// setting color-scheme is the entire mechanism. See blueprint/04-color-modes.md.
// ─────────────────────────────────────────────────────────────────────────────

function stanza_color_mode_bootstrap() {
	?>
	<script>
	try{var m=localStorage.getItem("stanza-color-mode");if(m==="light"||m==="dark"){document.documentElement.style.colorScheme=m;}}catch(e){}
	</script>
	<?php
}
add_action( 'wp_head', 'stanza_color_mode_bootstrap', 0 );

// ─────────────────────────────────────────────────────────────────────────────
// Pattern category.
// ─────────────────────────────────────────────────────────────────────────────

function stanza_pattern_categories() {
	register_block_pattern_category( 'stanza', array(
		'label' => __( 'Stanza', 'stanza' ),
	) );
}
add_action( 'init', 'stanza_pattern_categories' );

// ─────────────────────────────────────────────────────────────────────────────
// Behavior filters ported from v1 (markup/data — not style). Class prefix
// renamed st- → stanza-; the matching CSS lives in per-block files.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Let a Query Loop filter by category slug via the block's "stanzaCategorySlug"
 * attribute (used by the project-posts pattern).
 */
function stanza_query_loop_category( $query, $block ) {
	if ( ! empty( $block->context['query']['stanzaCategorySlug'] ) ) {
		$query['category_name'] = sanitize_title( $block->context['query']['stanzaCategorySlug'] );
	}
	return $query;
}
add_filter( 'query_loop_block_query_vars', 'stanza_query_loop_category', 10, 2 );

/**
 * Multipage post navigation markup (wp_link_pages), styled by
 * assets/css/blocks/core-post-content.css.
 */
function stanza_link_pages_args( $args ) {
	$args['before']      = '<nav class="stanza-page-links" aria-label="' . esc_attr__( 'Page', 'stanza' ) . '"><span class="stanza-page-links-label">' . esc_html__( 'Pages', 'stanza' ) . '</span>';
	$args['after']       = '</nav>';
	$args['link_before'] = '<span class="stanza-page-link">';
	$args['link_after']  = '</span>';
	return $args;
}
add_filter( 'wp_link_pages_args', 'stanza_link_pages_args' );

/**
 * Show the single-post "Updated" date (the Post Date block with the
 * stanza-updated-date class, bound to the modified date) only when the post
 * was edited on a later day than it was published, and label it.
 *
 * @param string   $block_content Rendered core/post-date block.
 * @param array    $block         Parsed block.
 * @param WP_Block $instance      Block instance, for the post context.
 * @return string
 */
function stanza_updated_date( $block_content, $block, $instance ) {
	if ( '' === $block_content || false === strpos( $block_content, 'stanza-updated-date' ) ) {
		return $block_content;
	}

	$post_id = isset( $instance->context['postId'] ) ? (int) $instance->context['postId'] : get_the_ID();
	if ( ! $post_id || get_the_modified_date( 'Y-m-d', $post_id ) <= get_the_date( 'Y-m-d', $post_id ) ) {
		return '';
	}

	/* translators: label before a post's last-updated date. */
	$label = esc_html__( 'Updated', 'stanza' );
	return preg_replace( '/<time\b/', $label . ' <time', $block_content, 1 );
}
add_filter( 'render_block_core/post-date', 'stanza_updated_date', 10, 3 );

// ─────────────────────────────────────────────────────────────────────────────
// Newsletter provider detection for the stanza/subscribe-form block.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * The MailPoet form the subscribe-form block falls back to.
 *
 * MailPoet exposes no public API for listing forms, so this reads the oldest
 * enabled, non-deleted form straight from its table and caches the id. The
 * result is only ever used as the DEFAULT for the `stanza_mailpoet_form_id`
 * filter, so a site that wants a specific form can still override it:
 *
 *     add_filter( 'stanza_mailpoet_form_id', fn() => 42 );
 *
 * @return int Form ID, or 0 when MailPoet is inactive or has no usable form.
 */
function stanza_default_mailpoet_form_id() {
	if ( ! class_exists( '\MailPoet\API\API' ) ) {
		return 0;
	}

	$cached = get_transient( 'stanza_mailpoet_form_id' );
	if ( false !== $cached ) {
		return (int) $cached;
	}

	global $wpdb;

	$table = $wpdb->prefix . 'mailpoet_forms';

	// Table name is built from the site prefix and a fixed MailPoet suffix, so it
	// cannot be prepared; the query takes no user input. Suppress errors so an
	// unmigrated MailPoet install degrades to the placeholder instead of a notice.
	$suppress = $wpdb->suppress_errors( true );
	// phpcs:disable WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching, WordPress.DB.PreparedSQL.InterpolatedNotPrepared
	$form_id = (int) $wpdb->get_var(
		"SELECT id FROM `{$table}` WHERE status = 'enabled' AND deleted_at IS NULL ORDER BY id ASC LIMIT 1"
	);
	// phpcs:enable
	$wpdb->suppress_errors( $suppress );

	set_transient( 'stanza_mailpoet_form_id', $form_id, HOUR_IN_SECONDS );

	return $form_id;
}

/**
 * Drop the cached form id when the plugin set changes, so activating MailPoet
 * or publishing a first form takes effect without waiting out the transient.
 */
function stanza_flush_mailpoet_form_cache() {
	delete_transient( 'stanza_mailpoet_form_id' );
}
add_action( 'activated_plugin', 'stanza_flush_mailpoet_form_cache' );
add_action( 'deactivated_plugin', 'stanza_flush_mailpoet_form_cache' );
add_action( 'switch_theme', 'stanza_flush_mailpoet_form_cache' );
