<?php
/**
 * Plugin wiring: config, assets, Elementor category + widgets, ACF field groups.
 */
namespace Brixmint\Kit;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** The design's config (data/kit.json), read once per request. */
function kit(): array {
	static $k = null;
	if ( null === $k ) {
		$raw = file_get_contents( dirname( FILE ) . '/data/kit.json' ); // phpcs:ignore WordPress.WP.AlternativeFunctions -- local plugin file
		$k   = json_decode( (string) $raw, true );
		if ( ! is_array( $k ) ) {
			$k = array( 'widgets' => array(), 'acf' => array( 'mode' => 'none' ), 'theme' => 'light' );
		}
	}
	return $k;
}

add_action(
	'init',
	function () {
		$k   = kit();
		$url = plugins_url( 'assets/', FILE );
		wp_register_style( PREFIX . '-fonts', (string) $k['fonts_url'], array(), null ); // phpcs:ignore WordPress.WP.EnqueuedResourceParameters.MissingVersion -- Google Fonts URL
		wp_register_style( PREFIX . '-fa', 'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css', array(), '6.5.2' );
		wp_register_style( PREFIX, $url . 'brixmint.css', array( PREFIX . '-fonts', PREFIX . '-fa' ), VERSION );
		wp_register_script( PREFIX . '-gsap', 'https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js', array(), '3.12.5', true );
		wp_register_script( PREFIX . '-st', 'https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/ScrollTrigger.min.js', array( PREFIX . '-gsap' ), '3.12.5', true );
		wp_register_script( PREFIX, $url . 'brixmint.js', array( PREFIX . '-st' ), VERSION, true );
	}
);

add_action(
	'elementor/elements/categories_registered',
	function ( $manager ) {
		$manager->add_category( PREFIX, array( 'title' => (string) kit()['category'], 'icon' => 'eicon-apps' ) );
	}
);

add_action(
	'elementor/widgets/register',
	function ( $widgets_manager ) {
		require_once __DIR__ . '/widget.php';
		require_once __DIR__ . '/widgets.php';
		foreach ( widget_classes() as $class ) {
			$widgets_manager->register( new $class() );
		}
	}
);

// Admin notice when Elementor is missing (WordPress 6.5+ also blocks activation via "Requires Plugins").
add_action(
	'admin_notices',
	function () {
		if ( did_action( 'elementor/loaded' ) || ! current_user_can( 'activate_plugins' ) ) {
			return;
		}
		echo '<div class="notice notice-warning"><p>' . esc_html( (string) kit()['category'] ) . ': please install and activate Elementor to use these widgets.</p></div>';
	}
);
