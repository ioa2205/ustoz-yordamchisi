/**
 * Girih geometry — the construction logic behind the signature moment.
 *
 * Girih patterns are built with compass and straightedge from a small rule set
 * with 5- and 10-fold symmetry. We generate the field the same way rather than
 * shipping a decorative image: star centres sit on a rhombic lattice, each star
 * is a {10/n} polygon, and the strapwork is the lattice itself made visible.
 *
 * Everything here is pure and deterministic — no randomness, no Date, no
 * window — so the server and the client render byte-identical SVG.
 */

export interface Star {
  /** Lattice position, in SVG user units. */
  cx: number
  cy: number
  /** Outer radius. */
  r: number
  /** Rotation in degrees. Alternating rows counter-rotate, as in real tilework. */
  rotation: number
  /** Row / column, so callers can map a star to a timetable cell. */
  row: number
  col: number
}

export interface GirihField {
  width: number
  height: number
  stars: Star[]
  /** Strapwork: the lattice made visible. Pairs of connected star centres. */
  straps: Array<{ x1: number; y1: number; x2: number; y2: number }>
}

/**
 * A 10-pointed star as a closed polygon path.
 *
 * `depth` is the ratio of inner to outer radius. 0.618 (the golden section)
 * gives the proportion the historical patterns actually use — the five-fold
 * geometry and phi are the same construction.
 */
export function starPath(cx: number, cy: number, r: number, points = 10, depth = 0.618): string {
  const inner = r * depth
  const step = Math.PI / points
  const parts: string[] = []
  for (let i = 0; i < points * 2; i += 1) {
    const radius = i % 2 === 0 ? r : inner
    // -90deg so a point faces up, which is how these are always set.
    const angle = i * step - Math.PI / 2
    const x = cx + radius * Math.cos(angle)
    const y = cy + radius * Math.sin(angle)
    parts.push(`${i === 0 ? 'M' : 'L'}${round(x)} ${round(y)}`)
  }
  parts.push('Z')
  return parts.join(' ')
}

/**
 * The same star described as a rectangle with an identical vertex count, so a
 * renderer can interpolate between the two without a morphing library.
 *
 * This is the geometric heart of the signature moment: the ornament and the
 * timetable cell are the same 20 points, in different positions.
 */
export function rectPath(
  cx: number,
  cy: number,
  halfW: number,
  halfH: number,
  points = 10,
): string {
  const perimeter = 4 * (halfW + halfH)
  const n = points * 2
  const parts: string[] = []
  for (let i = 0; i < n; i += 1) {
    const d = (i / n) * perimeter
    const [x, y] = pointOnRect(d, halfW, halfH)
    parts.push(`${i === 0 ? 'M' : 'L'}${round(cx + x)} ${round(cy + y)}`)
  }
  parts.push('Z')
  return parts.join(' ')
}

/** Walk `d` units clockwise around a rectangle centred on the origin. */
function pointOnRect(d: number, halfW: number, halfH: number): [number, number] {
  const w = halfW * 2
  const h = halfH * 2
  let rest = d
  if (rest < w) return [-halfW + rest, -halfH]
  rest -= w
  if (rest < h) return [halfW, -halfH + rest]
  rest -= h
  if (rest < w) return [halfW - rest, halfH]
  rest -= w
  return [-halfW, halfH - rest]
}

/**
 * Build a girih field on a rhombic lattice.
 *
 * Rows are offset by half a column so the stars interlock rather than sitting
 * in a plain grid — the offset is what makes it read as tilework instead of
 * wallpaper.
 */
export function buildField(
  cols: number,
  rows: number,
  r: number,
  gap = 2.05,
): GirihField {
  const stepX = r * gap
  const stepY = r * gap * 0.86
  const stars: Star[] = []

  for (let row = 0; row < rows; row += 1) {
    const offset = row % 2 === 1 ? stepX / 2 : 0
    for (let col = 0; col < cols; col += 1) {
      stars.push({
        cx: round(col * stepX + offset + stepX / 2),
        cy: round(row * stepY + stepY / 2),
        r,
        // Alternating counter-rotation, as the historical patterns do.
        rotation: row % 2 === 1 ? 18 : 0,
        row,
        col,
      })
    }
  }

  // Strapwork is the lattice itself: connect each star to its right and
  // lower-diagonal neighbours. Never a rectangle around anything (doc S6.1).
  const straps: GirihField['straps'] = []
  const at = (row: number, col: number) =>
    stars.find((s) => s.row === row && s.col === col)

  for (const star of stars) {
    const right = at(star.row, star.col + 1)
    if (right) straps.push({ x1: star.cx, y1: star.cy, x2: right.cx, y2: right.cy })

    const below = at(star.row + 1, star.col)
    if (below) straps.push({ x1: star.cx, y1: star.cy, x2: below.cx, y2: below.cy })

    const belowAdj = at(star.row + 1, star.col + (star.row % 2 === 1 ? 1 : -1))
    if (belowAdj) {
      straps.push({ x1: star.cx, y1: star.cy, x2: belowAdj.cx, y2: belowAdj.cy })
    }
  }

  const lastRowOffset = (rows - 1) % 2 === 1 ? stepX / 2 : 0
  return {
    width: round((cols - 1) * stepX + lastRowOffset + stepX),
    height: round((rows - 1) * stepY + stepY),
    stars,
    straps,
  }
}

function round(n: number): number {
  return Math.round(n * 100) / 100
}
