// Brix: the Brixmint mascot. A small mint brick with a seedling on top, drawn from a 16x16 pixel grid.
// The sprite data below is plain JSON between the @sprite markers: scripts/make-icons.mjs reads it
// to render the app icons, so keep it valid JSON (double quotes, no trailing commas).

export type MascotMood = 'idle' | 'thinking' | 'happy' | 'error'

type Pixel = [number, number, string]
type Face = { eyes: Pixel[]; mouth: Pixel[] }
type Sprite = {
  palette: Record<string, string>
  grid: string[]
  blink: Pixel[]
  faces: Record<MascotMood, Face>
}

const SPRITE: Sprite = /* @sprite-start */ {
  "palette": {
    "H": "#a6f4cf", "B": "#4ddc9a", "S": "#2fbf7c", "D": "#1f9a63",
    "L": "#2bb673", "l": "#86ebbb", "T": "#1f9a63", "F": "#14633f",
    "E": "#0b1611", "W": "#ffffff", "M": "#0b1611", "C": "#f4a3c2", "P": "#ff7d9c"
  },
  "grid": [
    ".........lll....",
    "....lL..lLLLL...",
    ".....LLTLLLL....",
    ".......T........",
    "..HHHHHHHHHHHH..",
    ".HHBBBBBBBBBBBS.",
    ".HBBBBBBBBBBBBS.",
    ".HBBBBBBBBBBBBS.",
    ".HBBBBBBBBBBBBS.",
    ".HBBBBBBBBBBBBS.",
    ".HBBBBBBBBBBBBS.",
    ".HBBBBBBBBBBBBS.",
    ".DDDDDDDDDDDDDD.",
    "..DDDDDDDDDDDD..",
    "...FF......FF...",
    "..FFF......FFF.."
  ],
  "blink": [[4, 8, "E"], [5, 8, "E"], [10, 8, "E"], [11, 8, "E"]],
  "faces": {
    "idle": {
      "eyes": [[4, 7, "W"], [5, 7, "E"], [4, 8, "E"], [5, 8, "E"], [10, 7, "W"], [11, 7, "E"], [10, 8, "E"], [11, 8, "E"]],
      "mouth": [[6, 10, "M"], [9, 10, "M"], [7, 11, "M"], [8, 11, "M"], [2, 9, "C"], [3, 9, "C"], [12, 9, "C"], [13, 9, "C"]]
    },
    "thinking": {
      "eyes": [[5, 6, "E"], [6, 6, "W"], [5, 7, "E"], [6, 7, "E"], [11, 6, "E"], [12, 6, "W"], [11, 7, "E"], [12, 7, "E"]],
      "mouth": [[8, 10, "M"], [9, 10, "M"], [2, 9, "C"], [3, 9, "C"], [12, 9, "C"], [13, 9, "C"]]
    },
    "happy": {
      "eyes": [[4, 7, "E"], [5, 7, "E"], [3, 8, "E"], [6, 8, "E"], [10, 7, "E"], [11, 7, "E"], [9, 8, "E"], [12, 8, "E"]],
      "mouth": [[6, 10, "M"], [7, 10, "M"], [8, 10, "M"], [9, 10, "M"], [7, 11, "P"], [8, 11, "P"], [2, 9, "C"], [3, 9, "C"], [12, 9, "C"], [13, 9, "C"]]
    },
    "error": {
      "eyes": [[3, 6, "E"], [5, 6, "E"], [4, 7, "E"], [3, 8, "E"], [5, 8, "E"], [10, 6, "E"], [12, 6, "E"], [11, 7, "E"], [10, 8, "E"], [12, 8, "E"]],
      "mouth": [[7, 10, "M"], [8, 10, "M"], [6, 11, "M"], [9, 11, "M"]]
    }
  }
} /* @sprite-end */

type Run = { x: number; y: number; w: number; c: string }

// Merge horizontal runs of the same colour so each row needs only a few <rect>s.
const gridRuns = (keep: (ch: string) => boolean): Run[] => {
  const runs: Run[] = []
  SPRITE.grid.forEach((row, y) => {
    let x = 0
    while (x < row.length) {
      const c = row[x]
      if (c === '.' || !keep(c)) { x++; continue }
      let w = 1
      while (row[x + w] === c) w++
      runs.push({ x, y, w, c })
      x += w
    }
  })
  return runs
}

const isLeaf = (c: string) => c === 'l' || c === 'L' || c === 'T'
const LEAF = gridRuns(isLeaf)
const FEET = gridRuns((c) => c === 'F')
const BODY = gridRuns((c) => !isLeaf(c) && c !== 'F')

const Runs = ({ runs }: { runs: Run[] }) => (
  <>{runs.map((r) => <rect key={`${r.x}.${r.y}`} x={r.x} y={r.y} width={r.w} height={1} fill={SPRITE.palette[r.c]} />)}</>
)
const Pixels = ({ px }: { px: Pixel[] }) => (
  <>{px.map(([x, y, c]) => <rect key={`${x}.${y}`} x={x} y={y} width={1} height={1} fill={SPRITE.palette[c]} />)}</>
)

type MascotProps = {
  /** Rendered size in CSS px. Multiples of 16 keep every pixel crisp. */
  size?: number
  mood?: MascotMood
  className?: string
  /** Accessible label. Leave empty when the mascot is decorative (default). */
  title?: string
}

export const Mascot = ({ size = 32, mood = 'idle', className = '', title }: MascotProps) => {
  const face = SPRITE.faces[mood]
  return (
    <svg
      viewBox="0 0 16 16" width={size} height={size} shapeRendering="crispEdges"
      className={`bx-mascot bx-mascot--${mood} shrink-0 ${className}`}
      role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}
    >
      <g className="bx-m-all">
        <g className="bx-m-feet"><Runs runs={FEET} /></g>
        <g className="bx-m-top">
          <g className="bx-m-leaf"><Runs runs={LEAF} /></g>
          <Runs runs={BODY} />
          <g className="bx-m-eyes-open"><Pixels px={face.eyes} /></g>
          {mood === 'idle' && <g className="bx-m-eyes-closed"><Pixels px={SPRITE.blink} /></g>}
          <Pixels px={face.mouth} />
        </g>
      </g>
    </svg>
  )
}
