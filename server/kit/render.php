<?php
/**
 * Brixmint section renderer (PHP port of shared/render.ts, same markup and class names).
 * Brixmint generates this plugin; edit the design in Brixmint and export again rather than editing here.
 */
namespace Brixmint\Kit;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** Scalar value of a field as trimmed text. */
function v( array $d, string $k ): string {
	if ( ! isset( $d[ $k ] ) ) {
		return '';
	}
	$x = $d[ $k ];
	if ( is_array( $x ) ) {
		$x = isset( $x['url'] ) ? $x['url'] : '';
	}
	return is_scalar( $x ) ? trim( (string) $x ) : '';
}

/** Rows of a list field. */
function rows( array $d, string $k ): array {
	return isset( $d[ $k ] ) && is_array( $d[ $k ] ) ? array_values( $d[ $k ] ) : array();
}

/** Text in a tag, or nothing when empty. */
function t( string $value, string $tag = 'span', string $cls = '' ): string {
	if ( '' === $value ) {
		return '';
	}
	return '<' . $tag . ( $cls ? ' class="' . esc_attr( $cls ) . '"' : '' ) . '>' . esc_html( $value ) . '</' . $tag . '>';
}

/** Image URL from a plugin asset name, a URL, an attachment id or an ACF/Elementor image array. */
function img_url( $v ): string {
	if ( is_array( $v ) ) {
		if ( ! empty( $v['url'] ) ) {
			return img_url( (string) $v['url'] );
		}
		if ( ! empty( $v['id'] ) ) {
			return (string) wp_get_attachment_image_url( (int) $v['id'], 'full' );
		}
		if ( ! empty( $v['ID'] ) ) {
			return (string) wp_get_attachment_image_url( (int) $v['ID'], 'full' );
		}
		return '';
	}
	if ( is_numeric( $v ) ) {
		return (string) wp_get_attachment_image_url( (int) $v, 'full' );
	}
	$v = trim( (string) $v );
	if ( '' === $v ) {
		return '';
	}
	if ( preg_match( '~^(https?:)?//~i', $v ) || 0 === strpos( $v, 'data:' ) ) {
		return $v;
	}
	return plugins_url( 'assets/img/' . rawurlencode( $v ), FILE );
}

function img_alt( $v, string $fallback ): string {
	if ( is_array( $v ) && ! empty( $v['alt'] ) ) {
		return (string) $v['alt'];
	}
	return $fallback;
}

function img( $v, string $cls = '', string $label = 'Image', string $alt = '' ): string {
	$u = img_url( $v );
	if ( '' === $u ) {
		return '<div class="bx-ph ' . esc_attr( $cls ) . '" role="img" aria-label="' . esc_attr( $label ) . '"><i class="fas fa-image"></i><span>' . esc_html( $label ) . '</span></div>';
	}
	return '<img class="' . esc_attr( $cls ) . '" src="' . esc_url( $u ) . '" alt="' . esc_attr( img_alt( $v, $alt ) ) . '" loading="lazy" />';
}

function btn( string $label, string $url, string $kind ): string {
	if ( '' === $label ) {
		return '';
	}
	return '<a class="bx-btn bx-btn-' . esc_attr( $kind ) . '" href="' . esc_url( '' !== $url ? $url : '#' ) . '"><span>' . esc_html( $label ) . '</span>'
		. ( 'secondary' !== $kind ? ' <i class="fas fa-arrow-right"></i>' : '' ) . '</a>';
}

function icon( string $name ): string {
	$name = preg_replace( '/[^a-z0-9-]/', '', strtolower( $name ) );
	return '<i class="fas fa-' . esc_attr( $name ? $name : 'star' ) . '"></i>';
}

function head( array $d, ?string $sub, string $mode = 'center' ): string {
	$eb = t( v( $d, 'eyebrow' ), 'span', 'bx-eyebrow' );
	$h  = t( v( $d, 'title' ), 'h2', 'bx-h2 bx-split' );
	$s  = null !== $sub ? t( $sub, 'p', 'bx-sub' ) : '';
	if ( 'split' === $mode && '' !== $s ) {
		return '<div class="bx-head bx-head-split bx-reveal"><div class="bx-head-l">' . $eb . $h . '</div><div class="bx-head-r">' . $s . '</div></div>';
	}
	return '<div class="bx-head' . ( 'center' === $mode ? ' bx-center' : '' ) . ' bx-reveal">' . $eb . $h . $s . '</div>';
}

// ---------- colour helpers (same maths as shared/spec.ts) ----------

function rgb( string $hex ): array {
	$h = ltrim( $hex, '#' );
	if ( 3 === strlen( $h ) ) {
		$h = $h[0] . $h[0] . $h[1] . $h[1] . $h[2] . $h[2];
	}
	if ( ! preg_match( '/^[0-9a-f]{6}$/i', $h ) ) {
		return array( 0, 0, 0 );
	}
	return array( hexdec( substr( $h, 0, 2 ) ), hexdec( substr( $h, 2, 2 ) ), hexdec( substr( $h, 4, 2 ) ) );
}

function luminance( string $hex ): float {
	$l = array_map(
		function ( $c ) {
			$c = $c / 255;
			return $c <= 0.03928 ? $c / 12.92 : pow( ( $c + 0.055 ) / 1.055, 2.4 );
		},
		rgb( $hex )
	);
	return 0.2126 * $l[0] + 0.7152 * $l[1] + 0.0722 * $l[2];
}

function contrast( string $a, string $b ): float {
	$x = luminance( $a );
	$y = luminance( $b );
	return ( max( $x, $y ) + 0.05 ) / ( min( $x, $y ) + 0.05 );
}

function readable( string $bg, string $dark = '#111111', string $light = '#ffffff' ): string {
	return contrast( $bg, $dark ) >= contrast( $bg, $light ) ? $dark : $light;
}

function alpha( string $hex, float $a ): string {
	$c = rgb( $hex );
	return 'rgba(' . $c[0] . ', ' . $c[1] . ', ' . $c[2] . ', ' . $a . ')';
}

function hex( string $v, string $fallback ): string {
	return preg_match( '/^#([0-9a-f]{3}|[0-9a-f]{6})$/i', trim( $v ) ) ? trim( $v ) : $fallback;
}

// ---------- sections ----------

/**
 * @param array $cfg Section config from kit.json (type, anchor, variant, colours, ...).
 * @param array $d   Field values (model ids from shared/model.ts).
 * @param array $col Colours: bg, text, heading, card.
 */
/** Long text: blank lines split paragraphs, lines starting with "- " become a bullet list (same rules as the preview). */
function rich_html( string $text ): string {
	if ( false !== strpos( $text, '<p' ) || false !== strpos( $text, '<ul' ) ) {
		return wp_kses_post( $text ); // Already HTML (from a WYSIWYG field).
	}
	$out = '';
	foreach ( preg_split( '/\n\s*\n/', str_replace( "\r", '', $text ) ) as $para ) {
		$words = array();
		$list  = array();
		$flush = function () use ( &$words, &$list, &$out ) {
			if ( $words ) {
				$out .= '<p>' . esc_html( implode( ' ', $words ) ) . '</p>';
			}
			if ( $list ) {
				$out .= '<ul><li>' . implode( '</li><li>', array_map( 'esc_html', $list ) ) . '</li></ul>';
			}
			$words = array();
			$list  = array();
		};
		foreach ( explode( "\n", $para ) as $line ) {
			$line = trim( $line );
			if ( '' === $line ) {
				continue;
			}
			if ( preg_match( '/^[-•*]\s+(.*)$/u', $line, $m ) ) {
				if ( $words ) {
					$out  .= '<p>' . esc_html( implode( ' ', $words ) ) . '</p>';
					$words = array();
				}
				$list[] = $m[1];
			} else {
				if ( $list ) {
					$flush();
				}
				$words[] = $line;
			}
		}
		$flush();
	}
	return $out;
}

function is_admin_preview(): bool {
	return class_exists( '\\Elementor\\Plugin' ) && \Elementor\Plugin::$instance->editor && \Elementor\Plugin::$instance->editor->is_edit_mode();
}

function render_section( array $cfg, array $d, array $col ): string {
	$type   = (string) $cfg['type'];
	$bg_img = isset( $d['__bg_image'] ) ? img_url( $d['__bg_image'] ) : '';
	$dark   = '#ffffff' === readable( $col['bg'] );
	$vars   = '--bg:' . $col['bg'] . ';--fg:' . $col['text'] . ';--hd:' . $col['heading'] . ';--card:' . $col['card']
		. ';--card-fg:' . $cfg['card_fg'] . ';--card-hd:' . $cfg['card_hd'] . ';--line:' . alpha( readable( $col['bg'] ), 0.1 );
	if ( '' !== $bg_img ) {
		$vars .= ";--sec-img:url('" . esc_url( $bg_img ) . "');--ov:" . ( (float) $cfg['overlay'] / 100 );
	}
	$open = function ( string $extra = '' ) use ( $cfg, $type, $bg_img, $dark, $vars ) {
		return '<section id="' . esc_attr( $cfg['anchor'] ) . '" class="bx-sec bx-s-' . esc_attr( $type )
			. ( '' !== $bg_img ? ' has-bg-img' : '' ) . ( $dark ? ' is-dark' : '' ) . $extra . '" style="' . esc_attr( $vars ) . '">';
	};

	switch ( $type ) {
		case 'hero':
			$solid    = ! empty( $cfg['solid'] );
			$hero_img = $solid ? '' : ( '' !== img_url( $d['image'] ?? '' ) ? ( $d['image'] ?? '' ) : ( $d['__bg_image'] ?? '' ) );
			$badges   = array_values( array_filter( array_map( function ( $r ) { return v( (array) $r, 'text' ); }, rows( $d, 'badges' ) ) ) );
			$badge_ul = '';
			if ( $badges ) {
				$badge_ul = '<ul class="bx-badges">';
				foreach ( $badges as $b ) {
					$badge_ul .= '<li><i class="fas fa-check-circle"></i><span>' . esc_html( $b ) . '</span></li>';
				}
				$badge_ul .= '</ul>';
			}
			$title = v( $d, 'title' );
			$hl    = v( $d, 'highlight' );
			$inner = esc_html( $title );
			if ( '' !== $hl && false !== strpos( $title, $hl ) ) {
				$inner = preg_replace( '/' . preg_quote( esc_html( $hl ), '/' ) . '/', '<mark>' . esc_html( $hl ) . '</mark>', $inner, 1 );
			}
			$copy = function ( bool $light ) use ( $d, $inner ) {
				return '<div class="bx-hero-copy">' . t( v( $d, 'eyebrow' ), 'span', 'bx-eyebrow bx-reveal' )
					. '<h1 class="bx-h1 bx-split">' . $inner . '</h1>'
					. t( v( $d, 'subtitle' ), 'p', 'bx-lead bx-reveal' )
					. '<div class="bx-actions bx-reveal">' . btn( v( $d, 'primary_label' ), v( $d, 'primary_url' ), $light ? 'light' : 'primary' )
					. btn( v( $d, 'secondary_label' ), v( $d, 'secondary_url' ), 'secondary' ) . '</div></div>';
			};
			$hero_url = img_url( $hero_img );
			$video    = (string) ( $cfg['video'] ?? '' );
			if ( '' !== $video ) {
				$bg    = '<div class="bx-hero-bg">' . ( '' !== $hero_url ? '<img src="' . esc_url( $hero_url ) . '" alt="' . esc_attr( img_alt( $hero_img, $title ) ) . '" />' : '' )
					. '<video class="bx-hero-video" src="' . esc_url( $video ) . '" autoplay muted loop playsinline preload="metadata" aria-hidden="true"'
					. ( '' !== $hero_url ? ' poster="' . esc_url( $hero_url ) . '"' : '' ) . '></video></div>';
				$solid = false;
			} elseif ( '' !== $hero_url ) {
				$bg = '<div class="bx-hero-bg"><img src="' . esc_url( $hero_url ) . '" alt="' . esc_attr( img_alt( $hero_img, $title ) ) . '" /></div>';
			} elseif ( $solid ) {
				$bg = '<div class="bx-hero-bg" style="background:' . esc_attr( $col['bg'] ) . '"></div>';
			} else {
				$bg = '<div class="bx-hero-bg bx-mesh"></div>';
			}
			$shade    = $solid ? '' : '<div class="bx-hero-shade"></div>';
			$dark_cls = $solid ? '' : ' is-dark';
			$light    = ! $solid || $dark;
			$variant  = (string) $cfg['variant'];
			if ( 'centered' === $variant ) {
				$hc_dark = ! empty( $cfg['hc_dark'] );
				$photo   = $solid ? '' : img_url( $d['__bg_image'] ?? '' );
				$under   = $solid ? '<div class="bx-hero-bg" style="background:' . esc_attr( $col['bg'] ) . '"></div>'
					: ( '' !== $photo ? '<div class="bx-hero-bg"><img src="' . esc_url( $photo ) . '" alt="" /></div><div class="bx-hero-shade"></div>' : '' );
				$shot    = (string) ( $cfg['mockup_html'] ?? '' );
				if ( '' === $shot ) {
					$shot = '<div class="bx-hc-shot"><div class="bx-ui-bar"><i></i><i></i><i></i></div>' . img( $d['image'] ?? '', 'bx-cover', 'Product screenshot', $title ) . '</div>';
				}
				return $open( ' bx-hero-centered' . ( $hc_dark ? ' is-dark' : '' ) ) . $under . '<div class="bx-hc-glow" aria-hidden="true"></div>'
					. '<div class="bx-wrap bx-hero-in bx-hc-in">' . $copy( $hc_dark ) . ( $badge_ul ? '<div class="bx-reveal">' . $badge_ul . '</div>' : '' ) . '</div>'
					. '<div class="bx-wrap bx-hc-stage"><div class="bx-hc-frame">' . $shot . '</div></div></section>';
			}
			if ( 'split' === $variant ) {
				$float = '';
				if ( isset( $badges[0] ) ) {
					$float .= '<div class="bx-float bx-float-a bx-reveal"><span class="bx-float-ic"><i class="fas fa-star"></i></span><strong>' . esc_html( $badges[0] ) . '</strong></div>';
				}
				if ( isset( $badges[1] ) ) {
					$float .= '<div class="bx-float bx-float-b bx-reveal"><span class="bx-float-ic"><i class="fas fa-check"></i></span><strong>' . esc_html( $badges[1] ) . '</strong></div>';
				}
				return $open( ' bx-hero-split' ) . '<div class="bx-wrap bx-split-grid"><div>' . $copy( false ) . ( $badge_ul ? '<div class="bx-reveal">' . $badge_ul . '</div>' : '' ) . '</div>'
					. '<div class="bx-hero-media-wrap"><div class="bx-hero-media bx-img-reveal">' . img( $d['image'] ?? '', 'bx-cover', 'Hero image', $title ) . '</div>' . $float . '</div></div></section>';
			}
			if ( 'immersive' === $variant ) {
				return $open( ' bx-hero-immersive' . $dark_cls ) . $bg . $shade . '<div class="bx-wrap bx-hero-in">' . $copy( $light )
					. ( $badge_ul ? '<aside class="bx-glass bx-reveal">' . $badge_ul . '</aside>' : '' )
					. '</div><div class="bx-scroll-cue" aria-hidden="true"><span></span></div></section>';
			}
			return $open( ' bx-hero-' . esc_attr( $variant ) . $dark_cls ) . '<div class="bx-hero-frame">' . $bg . $shade
				. '<div class="bx-wrap bx-hero-in bx-center">' . $copy( $light ) . ( $badge_ul ? '<div class="bx-reveal">' . $badge_ul . '</div>' : '' ) . '</div></div></section>';

		case 'marquee':
			$items = '';
			foreach ( rows( $d, 'items' ) as $r ) {
				$w = v( (array) $r, 'text' );
				if ( '' !== $w ) {
					$items .= '<span class="bx-mq-item"><span>' . esc_html( $w ) . '</span></span><span class="bx-dot"></span>';
				}
			}
			$dup = str_replace( array( 'class="bx-mq-item"', 'class="bx-dot"' ), array( 'class="bx-mq-item bx-mq-dup" aria-hidden="true"', 'class="bx-dot bx-mq-dup" aria-hidden="true"' ), $items );
			return $open() . '<div class="bx-mq"><div class="bx-mq-track">' . $items . $dup . '</div></div></section>';

		case 'about':
			$ticks = '';
			foreach ( rows( $d, 'bullets' ) as $r ) {
				$x = v( (array) $r, 'text' );
				if ( '' !== $x ) {
					$ticks .= '<li><i class="fas fa-check"></i><span>' . esc_html( $x ) . '</span></li>';
				}
			}
			return $open() . '<div class="bx-wrap bx-two ' . ( 'right' === ( $cfg['image_side'] ?? '' ) ? 'bx-rev' : '' ) . '">'
				. '<div class="bx-media bx-img-reveal">' . img( $d['image'] ?? '', 'bx-cover', 'About image', v( $d, 'title' ) ) . '</div>'
				. '<div class="bx-copy">' . head( $d, null, 'left' ) . t( v( $d, 'text' ), 'p', 'bx-text bx-reveal' )
				. ( $ticks ? '<ul class="bx-ticks bx-reveal">' . $ticks . '</ul>' : '' )
				. '<div class="bx-reveal">' . btn( v( $d, 'button_label' ), v( $d, 'button_url' ), 'primary' ) . '</div></div></div></section>';

		case 'services':
			$items = rows( $d, 'items' );
			if ( 'bento' === ( $cfg['layout'] ?? '' ) && count( $items ) >= 4 ) {
				$n     = count( $items );
				$rest  = $n - 3;
				$last  = $rest % 3;
				$tiles = '';
				foreach ( $items as $k => $r ) {
					$r = (array) $r;
					if ( $k < 3 ) {
						$span = 0 === $k ? 'lg' : 's';
					} else {
						$j    = $k - 3;
						$span = $j < $rest - $last ? 'third' : ( 1 === $last ? 'full' : 'half' );
					}
					$has    = 'lg' === $span && '' !== img_url( $r['image'] ?? '' );
					$tiles .= '<article class="bx-card bx-bt bx-bt-' . $span . '"><span class="bx-icon">' . icon( v( $r, 'icon' ) ) . '</span>'
						. '<div class="bx-bt-copy">' . t( v( $r, 'title' ), 'h3', 'bx-h3' ) . t( v( $r, 'text' ), 'p', 'bx-text' ) . '</div>'
						. ( $has ? '<div class="bx-bt-media">' . img( $r['image'], 'bx-cover', 'Image', v( $r, 'title' ) ) . '</div>' : '' ) . '</article>';
				}
				return $open() . '<div class="bx-wrap">' . head( $d, v( $d, 'subtitle' ), 'split' ) . '<div class="bx-bento bx-stagger">' . $tiles . '</div></div></section>';
			}
			$cards = '';
			foreach ( rows( $d, 'items' ) as $k => $r ) {
				$r      = (array) $r;
				$has    = '' !== img_url( $r['image'] ?? '' );
				$cards .= '<article class="bx-card bx-svc' . ( $has ? ' has-img' : '' ) . '">'
					. ( $has ? '<div class="bx-card-media">' . img( $r['image'], 'bx-cover', 'Image', v( $r, 'title' ) ) . '</div>' : '<span class="bx-icon">' . icon( v( $r, 'icon' ) ) . '</span>' )
					. t( v( $r, 'title' ), 'h3', 'bx-h3' ) . t( v( $r, 'text' ), 'p', 'bx-text' ) . '</article>';
			}
			return $open() . '<div class="bx-wrap">' . head( $d, v( $d, 'subtitle' ), 'split' ) . '<div class="bx-grid bx-stagger">' . $cards . '</div></div></section>';

		case 'steps':
			$li = '';
			foreach ( rows( $d, 'items' ) as $k => $r ) {
				$r   = (array) $r;
				$li .= '<li class="bx-card bx-step"><span class="bx-num">' . str_pad( (string) ( $k + 1 ), 2, '0', STR_PAD_LEFT ) . '</span>'
					. t( v( $r, 'title' ), 'h3', 'bx-h3' ) . t( v( $r, 'text' ), 'p', 'bx-text' ) . '</li>';
			}
			return $open() . '<div class="bx-wrap">' . head( $d, v( $d, 'subtitle' ), 'split' ) . '<ol class="bx-grid bx-steps bx-stagger">' . $li . '</ol></div></section>';

		case 'checklist':
			$has = '' !== img_url( $d['image'] ?? '' );
			$li  = '';
			foreach ( rows( $d, 'items' ) as $r ) {
				$r   = (array) $r;
				$li .= '<li><span class="bx-icon bx-icon-sm">' . icon( v( $r, 'icon' ) ) . '</span><div>' . t( v( $r, 'title' ), 'h3', 'bx-h4' ) . t( v( $r, 'text' ), 'p', 'bx-text' ) . '</div></li>';
			}
			return $open() . '<div class="bx-wrap ' . ( $has ? 'bx-two' : '' ) . '">'
				. ( $has ? '<div class="bx-media bx-img-reveal">' . img( $d['image'], 'bx-cover', 'Image', v( $d, 'title' ) ) . '</div>' : '' )
				. '<div>' . head( $d, v( $d, 'subtitle' ), $has ? 'left' : 'center' )
				. '<ul class="bx-checks bx-stagger ' . ( $has ? '' : 'bx-checks-2' ) . '">' . $li . '</ul></div></div></section>';

		case 'pricing':
			$cards = '';
			foreach ( rows( $d, 'plans' ) as $r ) {
				$r     = (array) $r;
				$hl    = in_array( strtolower( v( $r, 'highlighted' ) ), array( 'yes', 'y', '1', 'true' ), true );
				$feats = '';
				foreach ( preg_split( '/\r\n|\r|\n/', v( $r, 'features' ) ) as $f ) {
					if ( '' !== trim( $f ) ) {
						$feats .= '<li><i class="fas fa-check"></i><span>' . esc_html( trim( $f ) ) . '</span></li>';
					}
				}
				$cards .= '<article class="bx-card bx-plan' . ( $hl ? ' is-hl' : '' ) . '">' . ( $hl ? '<span class="bx-ribbon">Most popular</span>' : '' )
					. t( v( $r, 'name' ), 'h3', 'bx-h3' )
					. '<div class="bx-price">' . t( v( $r, 'price' ), 'span', 'bx-amount' ) . t( v( $r, 'period' ), 'span', 'bx-period' ) . '</div>'
					. '<ul class="bx-ticks">' . $feats . '</ul>' . btn( v( $r, 'button_label' ), v( $r, 'button_url' ), $hl ? 'primary' : 'secondary' ) . '</article>';
			}
			return $open() . '<div class="bx-wrap">' . head( $d, v( $d, 'subtitle' ) ) . '<div class="bx-grid bx-prices bx-stagger">' . $cards . '</div></div></section>';

		case 'stats':
			$out = '';
			foreach ( rows( $d, 'items' ) as $r ) {
				$r   = (array) $r;
				$val = v( $r, 'value' );
				if ( preg_match( '/^([^\d]*)(\d[\d,]*)(.*)$/', $val, $m ) ) {
					$strong = '<strong class="bx-stat-v">' . esc_html( $m[1] ) . '<span class="bx-count" data-to="' . esc_attr( str_replace( ',', '', $m[2] ) ) . '">' . esc_html( $m[2] ) . '</span>' . esc_html( $m[3] ) . '</strong>';
				} else {
					$strong = t( $val, 'strong', 'bx-stat-v' );
				}
				$out .= '<div class="bx-stat">' . $strong . t( v( $r, 'label' ), 'span', 'bx-stat-l' ) . '</div>';
			}
			return $open() . '<div class="bx-wrap"><div class="bx-stats-grid bx-stagger">' . $out . '</div></div></section>';

		case 'testimonials':
			$out = '';
			foreach ( rows( $d, 'items' ) as $r ) {
				$r     = (array) $r;
				$stars = max( 1, min( 5, (int) v( $r, 'rating' ) ? (int) v( $r, 'rating' ) : 5 ) );
				$name  = v( $r, 'name' );
				$ini   = '';
				foreach ( array_slice( preg_split( '/\s+/', $name, -1, PREG_SPLIT_NO_EMPTY ), 0, 2 ) as $w ) {
					$ini .= function_exists( 'mb_substr' ) ? mb_strtoupper( mb_substr( $w, 0, 1 ) ) : strtoupper( $w[0] );
				}
				$out .= '<figure class="bx-card bx-quote"><i class="fas fa-quote-left bx-qmark" aria-hidden="true"></i>'
					. '<div class="bx-stars" aria-label="' . $stars . ' out of 5">' . str_repeat( '<i class="fas fa-star"></i>', $stars ) . '</div>'
					. t( v( $r, 'quote' ), 'blockquote', 'bx-text' )
					. '<figcaption><span class="bx-avatar">' . esc_html( $ini ? $ini : '★' ) . '</span><span>' . t( $name, 'strong' ) . t( v( $r, 'role' ), 'small' ) . '</span></figcaption></figure>';
			}
			return $open() . '<div class="bx-wrap">' . head( $d, null ) . '<div class="bx-grid bx-stagger">' . $out . '</div></div></section>';

		case 'gallery':
			$imgs = array_values( array_filter( array_map( function ( $r ) { return ( (array) $r )['image'] ?? ''; }, rows( $d, 'images' ) ), function ( $x ) { return '' !== img_url( $x ); } ) );
			if ( ! $imgs ) {
				$imgs = array( '', '', '', '', '' );
			}
			$out = '';
			foreach ( $imgs as $im ) {
				$out .= '<div class="bx-g-item">' . img( $im, 'bx-cover', 'Gallery image', v( $d, 'title' ) ) . '</div>';
			}
			return $open() . '<div class="bx-wrap">' . ( '' !== v( $d, 'title' ) ? head( $d, null ) : '' ) . '<div class="bx-gallery bx-stagger">' . $out . '</div></div></section>';

		case 'faq':
			$out = '';
			foreach ( rows( $d, 'items' ) as $k => $r ) {
				$r    = (array) $r;
				$out .= '<details' . ( 0 === $k ? ' open' : '' ) . '><summary><span>' . esc_html( v( $r, 'q' ) ) . '</span><i class="fas fa-plus"></i></summary>' . t( v( $r, 'a' ), 'p', 'bx-text' ) . '</details>';
			}
			return $open() . '<div class="bx-wrap bx-faq-wrap">' . head( $d, null, 'left' ) . '<div class="bx-faq bx-stagger">' . $out . '</div></div></section>';

		case 'cta':
			$u = img_url( $d['image'] ?? '' );
			return $open() . '<div class="bx-wrap"><div class="bx-cta-box' . ( $u ? ' has-img' : '' ) . ' bx-reveal">'
				. ( $u ? '<img class="bx-cta-img" src="' . esc_url( $u ) . '" alt="" />' : '' )
				. '<div class="bx-cta-copy">' . t( v( $d, 'title' ), 'h2', 'bx-h2' ) . t( v( $d, 'text' ), 'p', 'bx-sub' ) . '</div>'
				. '<div class="bx-actions">' . btn( v( $d, 'primary_label' ), v( $d, 'primary_url' ), 'light' ) . btn( v( $d, 'secondary_label' ), v( $d, 'secondary_url' ), 'secondary' ) . '</div>'
				. '</div></div></section>';

		case 'contact':
			$list = '';
			foreach ( array( 'phone' => 'phone', 'email' => 'envelope', 'address' => 'map-marker-alt', 'hours' => 'clock' ) as $key => $ic ) {
				if ( '' !== v( $d, $key ) ) {
					$list .= '<li><span class="bx-icon bx-icon-sm"><i class="fas fa-' . $ic . '"></i></span><span>' . esc_html( v( $d, $key ) ) . '</span></li>';
				}
			}
			if ( ! empty( $cfg['form'] ) ) {
				// The enquiry form comes from a form plugin shortcode (Contact Form 7, WPForms, Fluent Forms...).
				$code = v( $d, 'form_shortcode' );
				$form = '' !== $code && function_exists( 'do_shortcode' )
					? do_shortcode( $code )
					: ( is_admin_preview() ? '<p class="bx-form-hint">Add a form shortcode (Contact Form 7, WPForms, Fluent Forms) in this widget or its ACF field.</p>' : '' );
				return $open( ' bx-has-form' ) . '<div class="bx-wrap bx-two bx-contact-form"><div>' . head( $d, v( $d, 'text' ), 'left' )
					. '<ul class="bx-contact-plain bx-contact-list bx-reveal">' . $list . '</ul></div>'
					. ( '' !== $form ? '<div class="bx-card bx-form bx-reveal">' . $form . '</div>' : '' ) . '</div></section>';
			}
			return $open() . '<div class="bx-wrap bx-two"><div>' . head( $d, v( $d, 'text' ), 'left' )
				. '<div class="bx-reveal">' . btn( v( $d, 'button_label' ), v( $d, 'button_url' ), 'primary' ) . '</div></div>'
				. '<ul class="bx-card bx-contact-list bx-reveal">' . $list . '</ul></div></section>';

		case 'pagehero':
			$photo = img_url( $d['image'] ?? '' );
			$title = v( $d, 'title' );
			if ( '' !== $photo ) {
				$bg = '<div class="bx-hero-bg"><img src="' . esc_url( $photo ) . '" alt="' . esc_attr( img_alt( $d['image'], $title ) ) . '" /></div><div class="bx-hero-shade"></div>';
			} else {
				$bg = ! empty( $cfg['mesh'] ) ? '<div class="bx-hero-bg bx-mesh"></div>' : '';
			}
			$home = function_exists( 'home_url' ) ? home_url( '/' ) : '/';
			return $open( '' !== $photo ? ' has-photo is-dark' : '' ) . $bg . '<div class="bx-wrap bx-ph-in">'
				. '<nav class="bx-crumbs bx-reveal" aria-label="Breadcrumb"><a href="' . esc_url( $home ) . '">Home</a><i class="fas fa-chevron-right" aria-hidden="true"></i><span>' . esc_html( $title ) . '</span></nav>'
				. t( v( $d, 'eyebrow' ), 'span', 'bx-eyebrow bx-reveal' )
				. t( $title, 'h1', 'bx-h1 bx-ph-title bx-split' )
				. t( v( $d, 'subtitle' ), 'p', 'bx-lead bx-reveal' ) . '</div></section>';

		case 'richtext':
			$blocks  = '';
			$toc     = '';
			$heads   = 0;
			$anchor  = (string) $cfg['anchor'];
			foreach ( rows( $d, 'blocks' ) as $k => $r ) {
				$r  = (array) $r;
				$h  = v( $r, 'heading' );
				$tx = v( $r, 'text' );
				if ( '' === $h && '' === $tx ) {
					continue;
				}
				$id = $anchor . '-' . ( $k + 1 );
				if ( '' !== $h ) {
					$heads++;
					$toc .= '<li><a href="#' . esc_attr( $id ) . '">' . esc_html( $h ) . '</a></li>';
				}
				$blocks .= '<div class="bx-rt-block" id="' . esc_attr( $id ) . '">' . t( $h, 'h2', 'bx-h3 bx-rt-h' )
					. '<div class="bx-rt-text">' . rich_html( $tx ) . '</div></div>';
			}
			$has_toc = ! empty( $cfg['toc'] ) && $heads > 3;
			return $open() . '<div class="bx-wrap bx-rt' . ( $has_toc ? ' has-toc' : '' ) . '">'
				. ( $has_toc ? '<aside class="bx-toc" aria-label="On this page"><strong>On this page</strong><ol>' . $toc . '</ol></aside>' : '' )
				. '<div class="bx-rt-body">' . t( v( $d, 'title' ), 'h2', 'bx-h2 bx-rt-title' ) . t( v( $d, 'updated' ), 'p', 'bx-rt-updated' )
				. $blocks . '</div></div></section>';
	}
	return '';
}

// ---------- header + footer ----------

function logo( array $d, string $cls ): string {
	$u = img_url( $d['logo'] ?? '' );
	if ( '' === $u ) {
		return '<span class="bx-logo-text ' . esc_attr( $cls ) . '">' . esc_html( v( $d, 'name' ) ) . '</span>';
	}
	return '<img class="bx-logo ' . esc_attr( $cls ) . '" src="' . esc_url( $u ) . '" alt="' . esc_attr( img_alt( $d['logo'], v( $d, 'name' ) ) ) . '" />';
}

/** Transparent logos (PNG/SVG/WebP) turn white on dark backgrounds; others get a light plate. */
function logo_on_dark_class( array $d ): string {
	$u = img_url( $d['logo'] ?? '' );
	if ( '' === $u ) {
		return '';
	}
	return preg_match( '/\.(png|svg|webp)(\?.*)?$/i', $u ) ? 'bx-logo-foot' : 'bx-logo-plate';
}

function render_header( array $cfg, array $d ): string {
	$nav = '';
	foreach ( rows( $d, 'nav' ) as $r ) {
		$r = (array) $r;
		if ( '' !== v( $r, 'label' ) ) {
			$nav .= '<a href="' . esc_url( v( $r, 'url' ) ? v( $r, 'url' ) : '#' ) . '"><span>' . esc_html( v( $r, 'label' ) ) . '</span></a>';
		}
	}
	$phone = v( $d, 'phone' );
	$cls   = 'dark' === ( $cfg['theme'] ?? '' ) && '' !== logo_on_dark_class( $d ) ? logo_on_dark_class( $d ) . ' bx-logo-head' : '';
	return '<header class="bx-header"><div class="bx-wrap bx-header-in">'
		. '<a href="' . esc_url( home_url( '/' ) ) . '" class="bx-brand" aria-label="' . esc_attr( v( $d, 'name' ) ) . ' home">' . logo( $d, $cls ) . '</a>'
		. '<nav class="bx-nav" aria-label="Main">' . $nav . '</nav>'
		. '<div class="bx-header-cta">' . ( '' !== $phone ? '<a class="bx-phone" href="tel:' . esc_attr( preg_replace( '/\s+/', '', $phone ) ) . '"><i class="fas fa-phone"></i><span>' . esc_html( $phone ) . '</span></a>' : '' )
		. btn( v( $d, 'cta_label' ), v( $d, 'cta_url' ), 'primary' ) . '</div></div></header>';
}

function render_footer( array $cfg, array $d ): string {
	$name   = v( $d, 'name' );
	$social = '';
	foreach ( rows( $d, 'social' ) as $r ) {
		$r  = (array) $r;
		$ic = preg_replace( '/[^a-z0-9-]/', '', strtolower( v( $r, 'icon' ) ) );
		if ( '' !== v( $r, 'url' ) && '' !== $ic ) {
			$social .= '<a href="' . esc_url( v( $r, 'url' ) ) . '" aria-label="' . esc_attr( $ic ) . '"><i class="fab fa-' . esc_attr( $ic ) . '"></i></a>';
		}
	}
	$menu = '';
	foreach ( rows( $d, 'nav' ) as $r ) {
		$r = (array) $r;
		if ( '' !== v( $r, 'label' ) ) {
			$menu .= '<a href="' . esc_url( v( $r, 'url' ) ? v( $r, 'url' ) : '#' ) . '">' . esc_html( v( $r, 'label' ) ) . '</a>';
		}
	}
	$services = '';
	foreach ( (array) ( $cfg['footer_services'] ?? array() ) as $x ) {
		$services .= '<a href="#">' . esc_html( (string) $x ) . '</a>';
	}
	$contact = '';
	if ( '' !== v( $d, 'phone' ) ) {
		$contact .= '<a href="tel:' . esc_attr( preg_replace( '/\s+/', '', v( $d, 'phone' ) ) ) . '"><i class="fas fa-phone"></i> ' . esc_html( v( $d, 'phone' ) ) . '</a>';
	}
	if ( '' !== v( $d, 'email' ) ) {
		$contact .= '<a href="mailto:' . esc_attr( v( $d, 'email' ) ) . '"><i class="fas fa-envelope"></i> ' . esc_html( v( $d, 'email' ) ) . '</a>';
	}
	if ( '' !== v( $d, 'address' ) ) {
		$contact .= '<span><i class="fas fa-map-marker-alt"></i> ' . esc_html( v( $d, 'address' ) ) . '</span>';
	}
	$legal = '';
	foreach ( (array) ( $cfg['legal'] ?? array() ) as $l ) {
		$legal .= '<a href="' . esc_url( home_url( (string) $l['url'] ) ) . '">' . esc_html( (string) $l['label'] ) . '</a>';
	}
	return '<footer class="bx-footer"><div class="bx-wrap"><div class="bx-foot-grid">'
		. '<div class="bx-foot-brand"><a href="' . esc_url( home_url( '/' ) ) . '" class="bx-brand">' . logo( $d, logo_on_dark_class( $d ) ) . '</a>' . t( v( $d, 'footer_text' ), 'p', 'bx-foot-text' )
		. ( $social ? '<div class="bx-social">' . $social . '</div>' : '' ) . '</div>'
		. '<div><h4 class="bx-foot-h">Menu</h4><nav class="bx-foot-links" aria-label="Footer">' . $menu . '</nav></div>'
		. ( $services ? '<div><h4 class="bx-foot-h">Services</h4><div class="bx-foot-links">' . $services . '</div></div>' : '' )
		. '<div><h4 class="bx-foot-h">Contact</h4><div class="bx-foot-links">' . $contact . '</div></div>'
		. '</div><div class="bx-foot-bar"><span>&copy; ' . esc_html( gmdate( 'Y' ) ) . ' ' . esc_html( $name ) . '. All rights reserved.</span><span class="bx-foot-legal">' . $legal . '</span></div>'
		. '</div><div class="bx-wordmark" aria-hidden="true">' . esc_html( $name ) . '</div></footer>';
}
