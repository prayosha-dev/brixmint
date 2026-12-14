<?php
/**
 * ACF: registers the design's field groups (and, with ACF Pro, a "Site settings" options page),
 * and reads field values for the widgets. Works with ACF (free) and ACF Pro.
 */
namespace Brixmint\Kit;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

add_action(
	'acf/init',
	function () {
		$a = isset( kit()['acf'] ) ? kit()['acf'] : array();
		if ( empty( $a['mode'] ) || 'none' === $a['mode'] ) {
			return;
		}
		if ( ! empty( $a['options_page'] ) && function_exists( 'acf_add_options_page' ) ) {
			acf_add_options_page(
				array(
					'page_title' => (string) $a['options_page']['title'],
					'menu_title' => (string) $a['options_page']['title'],
					'menu_slug'  => (string) $a['options_page']['slug'],
					'capability' => 'edit_posts',
					'icon_url'   => 'dashicons-admin-site-alt3',
					'redirect'   => false,
				)
			);
		}
		if ( function_exists( 'acf_add_local_field_group' ) ) {
			foreach ( (array) $a['groups'] as $group ) {
				// Inner pages: "@slug:about" becomes the ID of the page with that slug (skipped until the page exists).
				foreach ( $group['location'] as $gi => $and ) {
					foreach ( $and as $ri => $rule ) {
						if ( is_string( $rule['value'] ) && 0 === strpos( $rule['value'], '@slug:' ) ) {
							$page = get_page_by_path( substr( $rule['value'], 6 ) );
							if ( ! $page ) {
								continue 3;
							}
							$group['location'][ $gi ][ $ri ]['value'] = (string) $page->ID;
						}
					}
				}
				acf_add_local_field_group( $group );
			}
		}
	}
);

function acf_get( string $name, bool $site ) {
	if ( ! function_exists( 'get_field' ) ) {
		return null;
	}
	$a = kit()['acf'];
	if ( $site && ! empty( $a['options_page'] ) ) {
		return get_field( $name, 'option' );
	}
	// Free mode keeps site fields on the front page so headers/footers on other pages read them from there.
	$post = $site ? (int) get_option( 'page_on_front' ) : false;
	return get_field( $name, $post ? $post : false );
}

function acf_filled( $v ): bool {
	if ( is_array( $v ) ) {
		return ! empty( $v['url'] ) || ! empty( $v['ID'] ) || ! empty( $v['id'] );
	}
	return null !== $v && false !== $v && '' !== trim( (string) $v );
}

/**
 * Replace widget values with ACF values where ACF has something.
 * Field names: "{key}_{field}", lists in ACF free "{key}_{list}_{n}_{field}", in ACF Pro a repeater "{key}_{list}".
 */
function acf_values( string $key, array $cfg, array $d ): array {
	if ( ! function_exists( 'get_field' ) ) {
		return $d;
	}
	$a     = kit()['acf'];
	$site  = in_array( $cfg['type'], array( 'header', 'footer' ), true );
	$fkey  = $site ? 'site' : $key;
	$slots = isset( $a['slots'] ) ? (int) $a['slots'] : 10;
	foreach ( $cfg['fields'] as $f ) {
		$name = $fkey . '_' . $f['id'];
		if ( 'list' !== $f['kind'] ) {
			$v = acf_get( $name, $site );
			if ( acf_filled( $v ) ) {
				$d[ $f['id'] ] = is_array( $v ) && 'image' !== $f['kind'] ? ( isset( $v['url'] ) ? $v['url'] : '' ) : $v;
			}
			continue;
		}
		$found = array();
		if ( 'pro' === $a['mode'] ) {
			$rows = acf_get( $name, $site );
			foreach ( is_array( $rows ) ? $rows : array() as $r ) {
				$row = array();
				foreach ( $f['fields'] as $sf ) {
					$row[ $sf['id'] ] = isset( $r[ $sf['id'] ] ) ? $r[ $sf['id'] ] : '';
				}
				$found[] = $row;
			}
		} else {
			for ( $n = 1; $n <= $slots; $n++ ) {
				$row = array();
				$any = false;
				foreach ( $f['fields'] as $sf ) {
					$v                = acf_get( $name . '_' . $n . '_' . $sf['id'], $site );
					$row[ $sf['id'] ] = acf_filled( $v ) ? $v : '';
					$any              = $any || acf_filled( $v );
				}
				if ( $any ) {
					$found[] = $row;
				}
			}
		}
		if ( $found ) {
			$d[ $f['id'] ] = $found;
		}
	}
	return $d;
}
