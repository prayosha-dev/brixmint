<?php
/**
 * Base Elementor widget: builds its controls from the section's content model (data/kit.json)
 * and renders with render.php. Each section of the design is a small subclass (includes/widgets.php).
 */
namespace Brixmint\Kit;

use Elementor\Controls_Manager;
use Elementor\Widget_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

abstract class Section_Widget extends Widget_Base {

	const KEY = '';

	protected function cfg(): array {
		$k = kit();
		return isset( $k['widgets'][ static::KEY ] ) ? $k['widgets'][ static::KEY ] : array( 'type' => '', 'title' => static::KEY, 'fields' => array() );
	}

	public function get_name(): string {
		return PREFIX . '_' . static::KEY;
	}

	public function get_title(): string {
		return (string) $this->cfg()['title'];
	}

	public function get_icon(): string {
		return isset( $this->cfg()['icon'] ) ? (string) $this->cfg()['icon'] : 'eicon-section';
	}

	public function get_categories(): array {
		return array( PREFIX );
	}

	public function get_keywords(): array {
		return array( 'brixmint', (string) $this->cfg()['type'], 'section' );
	}

	public function get_style_depends(): array {
		return array( PREFIX );
	}

	public function get_script_depends(): array {
		return array( PREFIX );
	}

	/** Elementor control arguments for one field of the content model. */
	protected function control_args( array $f, $default ): array {
		$base = array(
			'label'   => (string) $f['label'],
			'dynamic' => array( 'active' => true ),
		);
		switch ( $f['kind'] ) {
			case 'textarea':
				return $base + array( 'type' => Controls_Manager::TEXTAREA, 'rows' => 4, 'default' => (string) $default );
			case 'url':
				return $base + array( 'type' => Controls_Manager::URL, 'default' => array( 'url' => (string) $default, 'is_external' => '', 'nofollow' => '' ) );
			case 'image':
				return $base + array( 'type' => Controls_Manager::MEDIA, 'default' => array( 'url' => img_url( (string) $default ), 'id' => '' ) );
			case 'icon':
				return $base + array(
					'type'        => Controls_Manager::TEXT,
					'default'     => (string) $default,
					'description' => 'Font Awesome name without "fa-", for example: tooth, star, heart, leaf.',
				);
			default:
				return $base + array( 'type' => Controls_Manager::TEXT, 'label_block' => true, 'default' => (string) $default );
		}
	}

	protected function register_controls(): void {
		$cfg = $this->cfg();
		$acf = isset( kit()['acf']['mode'] ) ? kit()['acf']['mode'] : 'none';

		$this->start_controls_section( 'bx_content', array( 'label' => 'Content', 'tab' => Controls_Manager::TAB_CONTENT ) );
		if ( 'none' !== $acf ) {
			$this->add_control(
				'bx_source',
				array(
					'label'       => 'Content source',
					'type'        => Controls_Manager::SELECT,
					'default'     => 'acf',
					'options'     => array(
						'acf'    => 'ACF fields (edit in the page / site settings)',
						'widget' => 'These widget settings',
					),
					'description' => 'ACF: empty ACF fields fall back to the text below.',
				)
			);
		}
		foreach ( $cfg['fields'] as $f ) {
			if ( 'list' === $f['kind'] ) {
				$sub = array();
				foreach ( $f['fields'] as $sf ) {
					$sub[] = array( 'name' => $sf['id'] ) + $this->control_args( $sf, '' );
				}
				$defaults = array();
				foreach ( $f['items'] as $item ) {
					$row = array();
					foreach ( $f['fields'] as $sf ) {
						$val = isset( $item[ $sf['id'] ] ) ? $item[ $sf['id'] ] : '';
						if ( 'image' === $sf['kind'] ) {
							$row[ $sf['id'] ] = array( 'url' => img_url( $val ), 'id' => '' );
						} elseif ( 'url' === $sf['kind'] ) {
							$row[ $sf['id'] ] = array( 'url' => $val, 'is_external' => '', 'nofollow' => '' );
						} else {
							$row[ $sf['id'] ] = $val;
						}
					}
					$defaults[] = $row;
				}
				$first = '';
				foreach ( $f['fields'] as $sf ) {
					if ( 'image' !== $sf['kind'] && 'icon' !== $sf['kind'] ) {
						$first = $sf['id'];
						break;
					}
				}
				$this->add_control(
					$f['id'],
					array(
						'label'         => (string) $f['label'],
						'type'          => Controls_Manager::REPEATER,
						'fields'        => $sub,
						'default'       => $defaults,
						'title_field'   => $first ? '{{{ ' . $first . ' }}}' : '',
						'prevent_empty' => false,
						'separator'     => 'before',
					)
				);
			} else {
				$this->add_control( $f['id'], $this->control_args( $f, $f['value'] ) );
			}
		}
		$this->end_controls_section();

		if ( isset( $cfg['colors'] ) ) {
			$this->start_controls_section( 'bx_style', array( 'label' => 'Section colours', 'tab' => Controls_Manager::TAB_STYLE ) );
			if ( 'hero' === $cfg['type'] ) {
				$this->add_control(
					'bx_variant',
					array(
						'label'   => 'Layout',
						'type'    => Controls_Manager::SELECT,
						'default' => (string) $cfg['variant'],
						'options' => array(
							'immersive' => 'Cinema (full-screen photo)',
							'split'     => 'Split (text + image)',
							'card'      => 'Card',
							'fullbleed' => 'Full bleed',
						),
					)
				);
			}
			foreach ( array( 'bg' => 'Background', 'heading' => 'Headings', 'text' => 'Text', 'card' => 'Cards' ) as $k => $label ) {
				$this->add_control( 'bx_' . $k, array( 'label' => $label, 'type' => Controls_Manager::COLOR, 'default' => (string) $cfg['colors'][ $k ] ) );
			}
			$this->add_control(
				'bx_bg_image',
				array(
					'label'   => 'Background image (optional)',
					'type'    => Controls_Manager::MEDIA,
					'default' => array( 'url' => img_url( (string) ( $cfg['bg_image'] ?? '' ) ), 'id' => '' ),
				)
			);
			$this->add_control(
				'bx_overlay',
				array(
					'label'   => 'Image darkness (%)',
					'type'    => Controls_Manager::NUMBER,
					'min'     => 0,
					'max'     => 90,
					'default' => (int) ( $cfg['overlay'] ?? 55 ),
				)
			);
			$this->end_controls_section();
		}
	}

	/** Field values from the widget settings, then ACF on top when chosen. */
	protected function values( array $s ): array {
		$cfg = $this->cfg();
		$d   = array();
		foreach ( $cfg['fields'] as $f ) {
			$raw = isset( $s[ $f['id'] ] ) ? $s[ $f['id'] ] : null;
			if ( 'list' === $f['kind'] ) {
				$d[ $f['id'] ] = array();
				foreach ( is_array( $raw ) ? $raw : array() as $row ) {
					$clean = array();
					foreach ( $f['fields'] as $sf ) {
						$clean[ $sf['id'] ] = $this->clean( $sf['kind'], isset( $row[ $sf['id'] ] ) ? $row[ $sf['id'] ] : '' );
					}
					$d[ $f['id'] ][] = $clean;
				}
			} else {
				$d[ $f['id'] ] = $this->clean( $f['kind'], $raw );
			}
		}
		if ( isset( $s['bx_source'] ) && 'acf' === $s['bx_source'] ) {
			$d = acf_values( static::KEY, $cfg, $d );
		}
		return $d;
	}

	protected function clean( string $kind, $raw ) {
		if ( 'image' === $kind ) {
			return is_array( $raw ) ? $raw : (string) $raw;
		}
		if ( is_array( $raw ) ) {
			return isset( $raw['url'] ) ? (string) $raw['url'] : '';
		}
		return null === $raw ? '' : (string) $raw;
	}

	protected function render(): void {
		$s   = $this->get_settings_for_display();
		$cfg = $this->cfg();
		$d   = $this->values( $s );
		$k   = kit();
		$out = '';
		if ( 'header' === $cfg['type'] ) {
			$out = render_header( $cfg, $d );
		} elseif ( 'footer' === $cfg['type'] ) {
			$out = render_footer( $cfg, $d );
		} else {
			$col = array();
			foreach ( array( 'bg', 'heading', 'text', 'card' ) as $c ) {
				$col[ $c ] = hex( isset( $s[ 'bx_' . $c ] ) ? (string) $s[ 'bx_' . $c ] : '', (string) $cfg['colors'][ $c ] );
			}
			if ( ! empty( $s['bx_variant'] ) ) {
				$cfg['variant'] = (string) $s['bx_variant'];
			}
			$cfg['overlay']  = isset( $s['bx_overlay'] ) && '' !== $s['bx_overlay'] ? (int) $s['bx_overlay'] : (int) ( $cfg['overlay'] ?? 55 );
			$d['__bg_image'] = isset( $s['bx_bg_image'] ) ? $s['bx_bg_image'] : '';
			// A colour picked in the widget means a solid hero, like the "make the hero red" rule in Brixmint.
			if ( 'hero' === $cfg['type'] && strtolower( $col['bg'] ) !== strtolower( (string) $cfg['colors']['bg'] ) && '' === img_url( $d['__bg_image'] ) ) {
				$cfg['solid'] = true;
			}
			$cfg['card_fg'] = readable( $col['card'], (string) $cfg['card_fg_dark'], '#ffffff' );
			$cfg['card_hd'] = readable( $col['card'], (string) $cfg['card_hd_dark'], '#ffffff' );
			$out            = render_section( $cfg, $d, $col );
		}
		echo '<div class="bx-root bx-theme-' . esc_attr( isset( $k['theme'] ) ? (string) $k['theme'] : 'light' ) . '">' . $out . '</div>'; // phpcs:ignore WordPress.Security.EscapeOutput -- built from escaped parts in render.php
	}
}
