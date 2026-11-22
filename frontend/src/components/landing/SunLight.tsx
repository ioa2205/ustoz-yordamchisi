/**
 * Window light on the page "walls". Pure decoration: every layer is
 * `aria-hidden`. Each SVG carries its own `<defs>`; ids take a suffix so two
 * lights can share a page (a page head and the closing, for instance).
 *
 * The home hero is morning; page heads carry the light of other hours
 * (midday, afternoon), and every closing wall is evening.
 */

/** Window panes in the morning light, in the 1600×1000 viewBox. */
const PANES: [number, number][] = [
  [1120, 40],
  [1470, 40],
  [1120, 500],
  [1470, 500],
]

/** Leaves of the branch whose shadow sways across the wall: x, y, rotation, scale. */
const LEAVES: [number, number, number, number][] = [
  [1590, 30, 150, 1.25],
  [1552, 70, 104, 1],
  [1514, 92, 172, 1.15],
  [1474, 128, 118, 1.05],
  [1440, 150, 186, 1.2],
  [1400, 184, 130, 0.95],
  [1364, 206, 166, 1.1],
  [1328, 242, 114, 1],
  [1290, 262, 178, 1.15],
  [1254, 298, 126, 0.9],
  [1214, 318, 160, 1.05],
  [1178, 354, 118, 0.95],
  [1140, 374, 172, 1],
  [1104, 410, 134, 0.85],
  [1068, 436, 166, 0.9],
  [1482, 226, 200, 0.9],
  [1452, 262, 140, 0.85],
  [1420, 298, 196, 0.8],
  [1390, 330, 150, 0.75],
]

export function MorningLight({ id = 'm' }: { id?: string }) {
  return (
    <div className="lp-sun" aria-hidden="true">
      <svg
        className="lp-sun-light"
        viewBox="0 0 1600 1000"
        preserveAspectRatio="xMaxYMin slice"
        focusable="false"
      >
        <defs>
          <filter id={`lp-glow-${id}`} x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="38" />
          </filter>
          <filter id={`lp-edge-${id}`} x="-10%" y="-10%" width="120%" height="120%">
            <feGaussianBlur stdDeviation="5" />
          </filter>
          <g id={`lp-panes-${id}`}>
            {PANES.map(([x, y]) => (
              <rect key={`${x}-${y}`} x={x} y={y} width="320" height="430" rx="6" />
            ))}
          </g>
        </defs>
        <g transform="matrix(1 0 -.42 1 0 0)">
          <use href={`#lp-panes-${id}`} fill="#FFE8C2" opacity=".9" filter={`url(#lp-glow-${id})`} />
          <use href={`#lp-panes-${id}`} fill="#FFFAF1" filter={`url(#lp-edge-${id})`} />
        </g>
      </svg>
      <svg
        className="lp-sun-leaves"
        viewBox="0 0 1600 1000"
        preserveAspectRatio="xMaxYMin slice"
        focusable="false"
      >
        <defs>
          <filter id={`lp-leaf-${id}`} x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="3.5" />
          </filter>
          <path id={`lp-lf-${id}`} d="M0 0C18-13 50-15 76 0 50 15 18 13 0 0Z" />
        </defs>
        <g filter={`url(#lp-leaf-${id})`} opacity=".92">
          <path
            className="lp-leaf-stem"
            d="M1650-30C1500 90 1320 240 1040 480M1500 170C1470 228 1440 280 1376 346"
          />
          <g className="lp-leaf">
            {LEAVES.map(([x, y, r, s], i) => (
              <use
                key={i}
                href={`#lp-lf-${id}`}
                transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}
              />
            ))}
          </g>
        </g>
      </svg>
    </div>
  )
}

type Pane = [x: number, y: number, w: number, h: number]

/** Light of a given hour: pane rectangles, how far they lean, how warm they are. */
const HOURS: Record<'noon' | 'afternoon', { panes: Pane[]; lean: number; glow: string; core: string }> = {
  /* Sun high: short, nearly upright patches on the right of the wall. */
  noon: {
    panes: [
      [1060, 60, 250, 330],
      [1340, 60, 250, 330],
      [1060, 420, 250, 330],
      [1340, 420, 250, 330],
    ],
    lean: -0.16,
    glow: '#FFE3B4',
    core: '#FFF7E8',
  },
  /* Sun lower: long panes leaning hard across the wall. */
  afternoon: {
    panes: [
      [1330, 30, 210, 720],
      [1580, 30, 210, 720],
    ],
    lean: -0.7,
    glow: '#FFE6BC',
    core: '#FFF9EF',
  },
}

/** Window light without the branch: used on the page heads. */
export function HourLight({ hour, id }: { hour: keyof typeof HOURS; id: string }) {
  const { panes, lean, glow, core } = HOURS[hour]
  return (
    <div className="lp-sun lp-sun-hour" aria-hidden="true">
      <svg
        className="lp-sun-light"
        viewBox="0 0 1600 1000"
        preserveAspectRatio="xMaxYMin slice"
        focusable="false"
      >
        <defs>
          <filter id={`lp-glow-${id}`} x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="40" />
          </filter>
          <filter id={`lp-edge-${id}`} x="-10%" y="-10%" width="120%" height="120%">
            <feGaussianBlur stdDeviation="5" />
          </filter>
          <g id={`lp-panes-${id}`}>
            {panes.map(([x, y, w, h]) => (
              <rect key={`${x}-${y}`} x={x} y={y} width={w} height={h} rx="6" />
            ))}
          </g>
        </defs>
        <g transform={`matrix(1 0 ${lean} 1 0 0)`}>
          <use href={`#lp-panes-${id}`} fill={glow} opacity=".85" filter={`url(#lp-glow-${id})`} />
          <use href={`#lp-panes-${id}`} fill={core} filter={`url(#lp-edge-${id})`} />
        </g>
      </svg>
    </div>
  )
}

export function EveningLight({ id = 'e' }: { id?: string }) {
  return (
    <div className="lp-eve" aria-hidden="true">
      <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" focusable="false">
        <defs>
          <filter id={`lp-glow-${id}`} x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="38" />
          </filter>
          <filter id={`lp-edge-${id}`} x="-10%" y="-10%" width="120%" height="120%">
            <feGaussianBlur stdDeviation="5" />
          </filter>
        </defs>
        <g transform="matrix(1 0 -.78 1 0 0)">
          <g transform="translate(560 0)">
            {[900, 1160].map((x) => (
              <rect
                key={`g${x}`}
                x={x}
                y="60"
                width="230"
                height="760"
                rx="6"
                fill="#FFE2B0"
                opacity=".55"
                filter={`url(#lp-glow-${id})`}
              />
            ))}
            {[900, 1160].map((x) => (
              <rect
                key={`p${x}`}
                x={x}
                y="60"
                width="230"
                height="760"
                rx="6"
                fill="#FFF6E7"
                filter={`url(#lp-edge-${id})`}
              />
            ))}
          </g>
        </g>
      </svg>
    </div>
  )
}
