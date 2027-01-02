<?php
/**
 * Notes: short posts in the category with the slug `notes`. They are ordinary
 * posts with their own layouts (templates/category-notes.html and
 * templates/single-note.html), and do not need a title.
 *
 * @package Stanza
 */

defined( 'ABSPATH' ) || exit;

const STANZA_NOTES_CATEGORY = 'notes';

/**
 * Use the Note template for posts in Notes, unless the post has a template of
 * its own.
 */
function stanza_note_template( $templates ) {
	$at = array_search( 'single-post.php', $templates, true );
	if ( false !== $at && in_category( STANZA_NOTES_CATEGORY, get_queried_object_id() ) ) {
		array_splice( $templates, $at, 0, 'single-note.php' );
	}
	return $templates;
}
add_filter( 'single_template_hierarchy', 'stanza_note_template' );

/**
 * Name an untitled note by its first words, so it can be told apart in WP Admin,
 * browser tabs and lists. Nothing is saved, and feeds keep the title empty.
 *
 * @param string      $title Post title.
 * @param int|WP_Post $post  Post.
 * @return string
 */
function stanza_note_title( $title, $post = 0 ) {
	if ( '' !== $title || is_feed() || ! in_category( STANZA_NOTES_CATEGORY, $post ) ) {
		return $title;
	}
	$post  = get_post( $post );
	$words = '' === $post->post_password ? wp_trim_words( strip_shortcodes( $post->post_content ), 8 ) : '';
	return '' !== $words ? $words : get_the_date( '', $post );
}
add_filter( 'the_title', 'stanza_note_title', 10, 2 );
add_filter( 'single_post_title', 'stanza_note_title', 10, 2 );

/**
 * The note layouts show a title only when the note has one. On its own page an
 * untitled note keeps its stand-in title as a heading for screen readers.
 */
function stanza_note_title_block( $html, $block, $instance ) {
	$class = isset( $block['attrs']['className'] ) ? $block['attrs']['className'] : '';
	if ( 'stanza-note-title' !== $class || '' !== get_post( $instance->context['postId'] )->post_title ) {
		return $html;
	}
	if ( ! is_singular() ) {
		return '';
	}
	$tag = new WP_HTML_Tag_Processor( $html );
	$tag->next_tag();
	$tag->add_class( 'screen-reader-text' );
	return $tag->get_updated_html();
}
add_filter( 'render_block_core/post-title', 'stanza_note_title_block', 10, 3 );

/**
 * Group the notes of one day on the Notes page: only the first shows the date.
 * The date is also the link to the note, so the others show a # link instead,
 * with the date kept for screen readers.
 */
function stanza_note_date_block( $html, $block, $instance ) {
	$class = isset( $block['attrs']['className'] ) ? $block['attrs']['className'] : '';
	if ( 'stanza-note-date' !== $class || ! is_category() ) {
		return $html;
	}
	$posts = $GLOBALS['wp_query']->posts;
	$at    = array_search( (int) $instance->context['postId'], wp_list_pluck( $posts, 'ID' ), true );
	if ( ! $at || get_the_date( 'Y-m-d', $posts[ $at ] ) !== get_the_date( 'Y-m-d', $posts[ $at - 1 ] ) ) {
		return $html;
	}
	$html = preg_replace( '~(<a\b[^>]*>)(.*?)</a>~s', '$1<span aria-hidden="true">#</span><span class="screen-reader-text">$2</span></a>', $html, 1 );
	$tag  = new WP_HTML_Tag_Processor( $html );
	$tag->next_tag();
	$tag->add_class( 'is-same-day' );
	return $tag->get_updated_html();
}
add_filter( 'render_block_core/post-date', 'stanza_note_date_block', 10, 3 );
