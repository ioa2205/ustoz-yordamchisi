/**
 * Dependency-free sparkline. A single normalized polyline + soft area fill,
 * coloured by the current accent. For the back-office we deliberately avoid a
 * charting library (see architecture: don't pull heavyweight deps).
 */
interface SparklineProps {
  data: number[]
  width?: number
  height?: number
  className?: string
  label?: string
}

export function Sparkline({ data, width = 120, height = 32, className, label }: SparklineProps) {
  if (data.length < 2) {
    return <div className={className} style={{ width, height }} aria-hidden />
  }
  const min = Math.min(...data)
  const max = Math.max(...data)
  const span = max - min || 1
  const stepX = width / (data.length - 1)
  const points = data.map((v, i) => {
    const x = i * stepX
    const y = height - ((v - min) / span) * height
    return [x, y] as const
  })
  const line = points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')
  const area = `${line} L${width} ${height} L0 ${height} Z`

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className={className}
      preserveAspectRatio="none"
      role="img"
      aria-label={label ?? 'trend sparkline'}
    >
      <path d={area} fill="var(--accent)" opacity={0.12} />
      <path
        d={line}
        fill="none"
        stroke="var(--accent)"
        strokeWidth={1.5}
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}
