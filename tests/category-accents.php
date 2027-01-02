<?php
/**
 * Category accent checks against a local WordPress with Stanza active.
 *
 * STANZA_TEST_WP_LOAD=/path/to/wp-load.php php tests/category-accents.php
 *
 * Creates its own categories and post, and removes them when it finishes.
 */
if ( ! defined( 'ABSPATH' ) ) {
	$bootstrap = getenv( 'STANZA_TEST_WP_LOAD' );
	if ( ! $bootstrap ) {
		throw new RuntimeException( 'Set STANZA_TEST_WP_LOAD to a local wp-load.php.' );
	}
	define( 'WP_DISABLE_FATAL_ERROR_HANDLER', true );
	require $bootstrap;
	ini_set( 'display_errors', '1' );
}
if ( 'local' !== wp_get_environment_type() ) {
	throw new RuntimeException( 'This check requires a local environment.' );
}
require_once ABSPATH . 'wp-admin/includes/user.php';

$failures = 0;
$check    = static function ( $name, $test ) use ( &$failures ) {
	try {
		$result = $test();
	} catch ( Throwable $e ) {
		$result = $e->getMessage();
	}
	if ( true === $result ) {
		echo 'PASS ', $name, PHP_EOL;
		return;
	}
	++$failures;
	echo 'FAIL ', $name, ': ', is_string( $result ) ? $result : wp_json_encode( $result ), PHP_EOL;
};
$same     = static function ( $expected, $actual ) {
	return $expected === $actual ? true : 'expected ' . wp_json_encode( $expected ) . ', got ' . wp_json_encode( $actual );
};

$made = array();
$term = static function ( $name, $slug, $parent = 0 ) use ( &$made ) {
	$found = get_term_by( 'slug', $slug, 'category' );
	if ( $found ) {
		return $found;
	}
	$new = wp_insert_term( $name, 'category', array( 'slug' => $slug, 'parent' => $parent ) );
	if ( is_wp_error( $new ) ) {
		throw new RuntimeException( $new->get_error_message() );
	}
	$made[] = $new['term_id'];
	return get_term( $new['term_id'], 'category' );
};

$reading = $term( 'Reading', 'reading' );
$plain   = $term( 'Accent plain', 'stanza-accent-plain' );
$child   = $term( 'Accent child', 'stanza-accent-child', $reading->term_id );
$greek   = $term( 'Ελληνικά', 'ελληνικά-accent' );
$users   = array();
foreach ( array( 'administrator', 'editor' ) as $role ) {
	$users[ $role ] = wp_insert_user( array( 'user_login' => 'stanza_accent_' . $role, 'user_pass' => wp_generate_password( 32 ), 'role' => $role ) );
}
$post_id = wp_insert_post( array( 'post_title' => 'Accent', 'post_status' => 'publish', 'post_date' => '2001-01-02 00:00:00', 'post_category' => array( $reading->term_id, $child->term_id, $plain->term_id, $greek->term_id ) ) );
$had     = get_term_meta( $reading->term_id, 'stanza_accent', true );
delete_term_meta( $reading->term_id, 'stanza_accent' );

$saved_get = $_GET;
$cleanup   = static function () use ( &$made, $users, $post_id, $reading, $had, $saved_get ) {
	$_GET = $saved_get;
	wp_set_current_user( 0 );
	wp_delete_post( $post_id, true );
	foreach ( array_reverse( $made ) as $id ) {
		wp_delete_term( $id, 'category' );
	}
	foreach ( $users as $id ) {
		wp_delete_user( $id );
	}
	delete_term_meta( $reading->term_id, 'stanza_accent' );
	if ( '' !== $had ) {
		update_term_meta( $reading->term_id, 'stanza_accent', $had );
	}
};
register_shutdown_function( $cleanup );

$accent = static function ( $term ) {
	return stanza_category_accent( get_term( $term->term_id, 'category' ) );
};
$save   = static function ( $term, $value, $role = 'administrator' ) use ( $users ) {
	wp_set_current_user( $users[ $role ] );
	$request = new WP_REST_Request( 'POST', '/wp/v2/categories/' . $term->term_id );
	$request->set_body_params( array( 'meta' => array( 'stanza_accent' => $value ) ) );
	return rest_do_request( $request )->get_status();
};
$links  = static function () use ( $post_id ) {
	clean_post_cache( $post_id );
	$html = get_the_term_list( $post_id, 'category', '', '|', '' );
	$out  = array();
	foreach ( explode( '|', $html ) as $link ) {
		$tag = new WP_HTML_Tag_Processor( $link );
		$tag->next_tag( 'A' );
		$out[ wp_strip_all_tags( $link ) ] = $tag->get_attribute( 'class' );
	}
	return $out;
};
$class  = static function ( $term ) {
	return 'stanza-term-' . $term->term_id;
};

// Resolution order.
foreach ( array( 'members' => 'tag-clay', 'reading' => 'tag-mustard', 'reading-now' => 'tag-mustard', 'up-next' => 'tag-mustard', 'finished' => 'tag-mustard', 'projects' => 'tag-sage', 'photography' => 'tag-petrol', 'notes' => 'tag-plum', 'featured' => 'brand-accent', 'essays' => 'brand-accent' ) as $slug => $color ) {
	$check( "{$slug} starts as {$color}", static function () use ( $slug, $color, $same, $accent, $term ) {
		return $same( "var(--wp--preset--color--{$color})", $accent( $term( ucfirst( $slug ), $slug ) ) );
	} );
}
$check( 'an unknown category uses the brand accent', static function () use ( $same, $accent, $plain ) {
	return $same( 'var(--wp--preset--color--brand-accent)', $accent( $plain ) );
} );
$check( 'a child does not take its parent color', static function () use ( $same, $accent, $child ) {
	return $same( 'var(--wp--preset--color--brand-accent)', $accent( $child ) );
} );
$check( 'a child theme can add starter colors', static function () use ( $same, $accent, $plain ) {
	$add = static function ( $map ) {
		return array( 'stanza-accent-plain' => 'tag-plum' ) + $map;
	};
	add_filter( 'stanza_category_accents', $add );
	$value = $accent( $plain );
	remove_filter( 'stanza_category_accents', $add );
	return $same( 'var(--wp--preset--color--tag-plum)', $value );
} );

// Saving.
$check( 'an administrator can save a palette color over a starter', static function () use ( $same, $save, $accent, $reading ) {
	return $same( array( 200, 'var(--wp--preset--color--tag-petrol)' ), array( $save( $reading, 'tag-petrol' ), $accent( $reading ) ) );
} );
$check( 'an administrator can save a custom color', static function () use ( $same, $save, $accent, $plain ) {
	return $same( array( 200, '#1a2b3c' ), array( $save( $plain, '#1a2b3c' ), $accent( $plain ) ) );
} );
$check( 'an editor cannot save a color', static function () use ( $same, $save, $accent, $plain ) {
	return $same( array( 403, '#1a2b3c' ), array( $save( $plain, '#ffffff', 'editor' ), $accent( $plain ) ) );
} );
$check( 'a renamed category keeps its saved color', static function () use ( $same, $accent, $plain ) {
	wp_update_term( $plain->term_id, 'category', array( 'name' => 'Accent renamed', 'slug' => 'stanza-accent-renamed' ) );
	return $same( '#1a2b3c', $accent( $plain ) );
} );
foreach ( array( '#12345', '#zzzzzz', 'red;}body{display:none', 'url(x)' ) as $bad ) {
	$check( "a malformed color is refused: {$bad}", static function () use ( $same, $save, $accent, $plain, $bad ) {
		return $same( array( 400, '#1a2b3c' ), array( $save( $plain, $bad ), $accent( $plain ) ) );
	} );
}
foreach ( array( 'no-such-color', 'accent-text', '#fff;}' ) as $bad ) {
	$check( "a stored value that is not a fixed color is ignored: {$bad}", static function () use ( $same, $accent, $reading, $bad ) {
		global $wpdb;
		$wpdb->update( $wpdb->termmeta, array( 'meta_value' => $bad ), array( 'term_id' => $reading->term_id, 'meta_key' => 'stanza_accent' ) );
		wp_cache_delete( $reading->term_id, 'term_meta' );
		return $same( 'var(--wp--preset--color--tag-mustard)', $accent( $reading ) );
	} );
}
$check( 'clearing the saved color restores the starter', static function () use ( $same, $save, $accent, $reading ) {
	$save( $reading, 'tag-petrol' );
	return $same( array( 200, 'var(--wp--preset--color--tag-mustard)', array() ), array( $save( $reading, null ), $accent( $reading ), get_term_meta( $reading->term_id, 'stanza_accent' ) ) );
} );

$check( 'WordPress stock colors, which the theme turns off, are not offered', static function () use ( $same ) {
	return $same( array( false, true ), array( isset( stanza_fixed_palette_colors()['vivid-red'] ), isset( stanza_fixed_palette_colors()['tag-clay'] ) ) );
} );

// Palette colors added by the owner or a child theme.
$with_palette = static function ( $colors, $test ) {
	$add = static function ( $data ) use ( $colors ) {
		return $data->update_with( array( 'version' => 3, 'settings' => array( 'color' => array( 'palette' => $colors ) ) ) );
	};
	add_filter( 'wp_theme_json_data_user', $add );
	wp_clean_theme_json_cache();
	try {
		return $test();
	} finally {
		remove_filter( 'wp_theme_json_data_user', $add );
		wp_clean_theme_json_cache();
	}
};
foreach ( array( 'custom-color-1', 'accent2', 'Brand_Blue' ) as $slug ) {
	$check( "an added palette color resolves to the variable WordPress prints: {$slug}", static function () use ( $with_palette, $save, $accent, $plain, $slug ) {
		return $with_palette( array( array( 'slug' => $slug, 'name' => 'Added', 'color' => '#7fc8b8' ) ), static function () use ( $save, $accent, $plain, $slug ) {
			$status = $save( $plain, $slug );
			$css    = $accent( $plain );
			$name   = preg_match( '/^var\((--[^)]+)\)$/D', $css, $m ) ? $m[1] : '';
			return 200 === $status && $name && str_contains( wp_get_global_stylesheet( array( 'variables' ) ), "{$name}: #7fc8b8;" ) ? true : "status {$status}, {$css}";
		} );
	} );
}
$check( 'a saved color on a category without a starter reaches the site CSS', static function () use ( $save, $plain ) {
	$save( $plain, '#1a2b3c' );
	$handle = 'stanza-core-post-terms';
	if ( ! wp_style_is( $handle, 'registered' ) ) {
		wp_register_style( $handle, false );
	}
	stanza_category_accent_styles();
	$css = implode( '', (array) wp_styles()->get_data( $handle, 'after' ) );
	return str_contains( $css, "body a.stanza-term-{$plain->term_id}{--stanza-category-accent:#1a2b3c}" ) ? true : $css;
} );
$check( 'the starter filter accepts non-Latin category slugs', static function () use ( $same, $accent, $greek ) {
	$add = static function ( $accents ) {
		return $accents + array( 'ελληνικά-accent' => 'tag-plum' );
	};
	add_filter( 'stanza_category_accents', $add );
	$got = $accent( $greek );
	remove_filter( 'stanza_category_accents', $add );
	return $same( 'var(--wp--preset--color--tag-plum)', $got );
} );

// Link classes.
$check( 'links identify their own category', static function () use ( $links, $class, $reading, $child, $greek, $same ) {
	$got = $links();
	return $same(
		array( 'stanza-category-reading ' . $class( $reading ), 'stanza-category-stanza-accent-child ' . $class( $child ), 'stanza-category--accent ' . $class( $greek ) ),
		array( $got['Reading'], $got['Accent child'], $got['Ελληνικά'] )
	);
} );
foreach ( array( 'a custom category base' => '/topics/%category%', 'plain permalinks' => '' ) as $label => $structure ) {
	$check( "links keep their classes with {$label}", static function () use ( $structure, $links, $class, $reading, $child, $same ) {
		global $wp_rewrite;
		$before = isset( $wp_rewrite->extra_permastructs['category'] ) ? $wp_rewrite->extra_permastructs['category'] : null;
		if ( '' === $structure ) {
			unset( $wp_rewrite->extra_permastructs['category'] );
		} else {
			$wp_rewrite->extra_permastructs['category']['struct'] = $structure;
		}
		$got = $links();
		$wp_rewrite->extra_permastructs['category'] = $before;
		return $same( array( 'stanza-category-reading ' . $class( $reading ), 'stanza-category-stanza-accent-child ' . $class( $child ) ), array( $got['Reading'], $got['Accent child'] ) );
	} );
}

exit( $failures ? 1 : 0 );
