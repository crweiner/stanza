<?php
/**
 * Appearance > Stanza: choose a color for each category label, and
 * switches for Notes and Reading.
 *
 * The screen reads and saves through the core categories REST API; see
 * stanza_register_category_accent_meta() and stanza_register_category_switches() for
 * the stored values.
 *
 * @package Stanza
 */

defined( 'ABSPATH' ) || exit;

function stanza_admin_menu() {
	$hook = add_theme_page(
		__( 'Stanza settings', 'stanza' ),
		__( 'Stanza', 'stanza' ),
		'edit_theme_options',
		'stanza',
		static function () {
			echo '<div class="wrap stanza-settings"><h1>' . esc_html__( 'Stanza settings', 'stanza' ) . '</h1><div id="stanza-settings"></div></div>';
		}
	);
	add_action( "admin_print_styles-{$hook}", 'wp_print_font_faces' );
	add_action( "load-{$hook}", 'stanza_load_admin_page' );
}
add_action( 'admin_menu', 'stanza_admin_menu' );

function stanza_load_admin_page() {
	add_action( 'admin_enqueue_scripts', 'stanza_admin_assets' );
}

function stanza_admin_assets() {
	$version = wp_get_theme( get_template() )->get( 'Version' );

	// The previews use the real label stylesheet, so they cannot drift from the site.
	wp_enqueue_style( 'stanza-label-preview', get_theme_file_uri( 'assets/css/blocks/core-post-terms.css' ), array(), $version );
	wp_add_inline_style( 'stanza-label-preview', wp_get_global_stylesheet( array( 'variables' ) ) );
	wp_enqueue_style( 'stanza-settings', get_theme_file_uri( 'assets/admin/settings.css' ), array( 'wp-components' ), $version );

	wp_enqueue_script( 'stanza-settings', get_theme_file_uri( 'assets/admin/settings.js' ), array( 'wp-api-fetch', 'wp-components', 'wp-element', 'wp-html-entities', 'wp-i18n' ), $version, true );
	wp_add_inline_script(
		'stanza-settings',
		'window.stanzaSettings = ' . wp_json_encode(
			array(
				'palette'       => array_values( stanza_fixed_palette_colors() ),
				'starters'      => (object) stanza_category_starter_accents(),
				'paletteUrl'    => admin_url( 'site-editor.php?p=%2Fstyles&section=%2Fcolors%2Fpalette' ),
				'categoriesUrl' => admin_url( 'edit-tags.php?taxonomy=category' ),
			),
			JSON_HEX_TAG
		) . ';',
		'before'
	);
	wp_set_script_translations( 'stanza-settings', 'stanza' );
}
