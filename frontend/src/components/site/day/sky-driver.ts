import { useSyncExternalStore } from 'react'
import { SKY_FRAG, SKY_VERT } from './sky-shader'

export type DayState = {
  sky: 'pending' | 'on' | 'off'
  tone: 'day' | 'dusk'
  clock: string
  index: number
  count: number
}
const initial: DayState = { sky: 'pending', tone: 'day', clock: '07:40', index: 0, count: 0 }
let state = initial
const subscribers = new Set<() => void>()
function publish(next: Partial<DayState>) {
  const value = { ...state, ...next }
  if ((Object.keys(value) as (keyof DayState)[]).every((key) => value[key] === state[key])) return
  state = value
  subscribers.forEach((listener) => listener())
}
function subscribe(listener: () => void) {
  subscribers.add(listener)
  return () => {
    subscribers.delete(listener)
  }
}
export function useDay() {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => initial,
  )
}

export type SkyFrame = { time: number; day: number; cover: number; pitch?: number }
const frameListeners = new Set<(frame: SkyFrame) => void>()
let latestFrame: SkyFrame | undefined
export function subscribeSkyFrame(listener: (frame: SkyFrame) => void) {
  frameListeners.add(listener)
  if (latestFrame) listener(latestFrame)
  return () => {
    frameListeners.delete(listener)
  }
}

export function createSky(canvas: HTMLCanvasElement, { matte = false, scale = 0.5 } = {}) {
  let gl: WebGLRenderingContext | null
  try {
    gl = canvas.getContext('webgl', {
      antialias: false,
      alpha: matte,
      premultipliedAlpha: true,
      powerPreference: 'low-power',
    })
  } catch {
    gl = null
  }
  if (!gl) return null
  const context = gl
  const shaders: WebGLShader[] = []
  const program = context.createProgram()
  const buffer = context.createBuffer()
  const release = () => {
    shaders.forEach((shader) => context.deleteShader(shader))
    context.deleteBuffer(buffer)
    context.deleteProgram(program)
    context.getExtension('WEBGL_lose_context')?.loseContext()
  }
  const compile = (type: number, source: string) => {
    const shader = context.createShader(type)
    if (!shader) throw new Error('Unable to allocate sky shader')
    shaders.push(shader)
    context.shaderSource(shader, source)
    context.compileShader(shader)
    if (!context.getShaderParameter(shader, context.COMPILE_STATUS)) {
      throw new Error(context.getShaderInfoLog(shader) ?? 'Unable to compile sky shader')
    }
    return shader
  }
  try {
    if (!program || !buffer) throw new Error('Unable to allocate sky program')
    context.attachShader(program, compile(context.VERTEX_SHADER, SKY_VERT))
    context.attachShader(program, compile(context.FRAGMENT_SHADER, SKY_FRAG))
    context.linkProgram(program)
    if (!context.getProgramParameter(program, context.LINK_STATUS))
      throw new Error('Unable to link sky shader')
    context.useProgram(program)
    context.bindBuffer(context.ARRAY_BUFFER, buffer)
    context.bufferData(
      context.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      context.STATIC_DRAW,
    )
    const location = context.getAttribLocation(program, 'p')
    context.enableVertexAttribArray(location)
    context.vertexAttribPointer(location, 2, context.FLOAT, false, 0, 0)
  } catch {
    release()
    return null
  }
  const uniforms = Object.fromEntries(
    ['uRes', 'uTime', 'uDay', 'uCover', 'uPitch', 'uMatte'].map((name) => [
      name,
      context.getUniformLocation(program!, name),
    ]),
  )
  context.uniform1f(uniforms.uMatte ?? null, matte ? 1 : 0)
  return {
    setScale(value: number) {
      scale = value
    },
    render({ time, day, cover, pitch = 0 }: SkyFrame) {
      if (context.isContextLost()) return false
      const w = Math.max(2, Math.round(canvas.clientWidth * scale))
      const h = Math.max(2, Math.round(canvas.clientHeight * scale))
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
        context.viewport(0, 0, w, h)
      }
      context.uniform2f(uniforms.uRes ?? null, w, h)
      context.uniform1f(uniforms.uTime ?? null, time)
      context.uniform1f(uniforms.uDay ?? null, day)
      context.uniform1f(uniforms.uCover ?? null, cover)
      context.uniform1f(uniforms.uPitch ?? null, pitch)
      context.drawArrays(context.TRIANGLES, 0, 3)
      return true
    },
    dispose: release,
  }
}

export type DayStop = { center: number; day: number; cover: number; minute: number }
export const clamp = (n: number) => Math.max(0, Math.min(1, n))
export function sampleStops(stops: readonly DayStop[], y: number) {
  if (!stops.length) return { day: 0, cover: 0.5, minute: 460, index: 0 }
  let i = 0
  while (i < stops.length - 2 && y > stops[i + 1]!.center) i++
  const a = stops[i]!
  const b = stops[i + 1] ?? a
  const k = clamp((y - a.center) / Math.max(1, b.center - a.center))
  const e = k * k * (3 - 2 * k)
  return {
    day: a.day + (b.day - a.day) * e,
    cover: a.cover + (b.cover - a.cover) * e,
    minute: a.minute + (b.minute - a.minute) * k,
    index: Math.max(0, Math.min(stops.length - 2, k < 0.5 ? i : i + 1)),
  }
}
export function clockTime(minute: number) {
  const m = Math.round(minute / 5) * 5
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

/** One layout-owned loop. Subscribers only receive changes to the chrome. */
export function startDaySky(canvas: HTMLCanvasElement, root: HTMLElement) {
  let disposed = false
  let stops: DayStop[] = []
  let cur: { day: number; cover: number } | undefined
  let raf = 0
  let measureRaf = 0
  let lastDraw = 0
  let frameCount = 0
  let frameTotal = 0
  let lowered = false
  const media = matchMedia('(prefers-reduced-motion: reduce)')
  let reduced = media.matches
  let scale = Math.min(1, Math.max(0.5, 760 / innerWidth))
  const sky = createSky(canvas, { scale })
  const setSky = (status: DayState['sky']) => {
    root.dataset.sky = status
    canvas.hidden = status === 'off'
    publish({ sky: status })
  }
  setSky(sky ? 'pending' : 'off')
  root.dataset.ready = 'true'
  root.dataset.motion = reduced ? 'off' : 'on'
  function measure() {
    const elements = [...root.querySelectorAll<HTMLElement>('[data-day][data-cover][data-min]')]
    // The transparent header shares the opening's flat tint if WebGL is absent.
    root.style.backgroundColor = elements[0]?.style.getPropertyValue('--uyd-bg') || '#86c3f7'
    const height = document.documentElement.scrollHeight
    stops = elements.map((element, i) => {
      const rect = element.getBoundingClientRect()
      let center = rect.top + scrollY + rect.height / 2
      if (i === 0) center = innerHeight / 2
      if (i === elements.length - 1) center = height - innerHeight / 2
      return {
        center,
        day: Number(element.dataset.day),
        cover: Number(element.dataset.cover),
        minute: Number(element.dataset.min),
      }
    })
    publish({ count: Math.max(0, elements.length - 1) })
  }
  function draw(ts: number) {
    if (disposed || document.hidden) return
    const target = sampleStops(stops, scrollY + innerHeight / 2)
    cur ??= { day: target.day, cover: target.cover }
    const ease = reduced ? 1 : 0.14
    cur.day += (target.day - cur.day) * ease
    cur.cover += (target.cover - cur.cover) * ease
    const tone = target.day > 0.66 ? 'dusk' : 'day'
    root.dataset.tone = tone
    publish({ tone, clock: clockTime(target.minute), index: target.index })
    const span = Math.max(1, document.documentElement.scrollHeight - innerHeight)
    const frame: SkyFrame = {
      time: reduced ? 40 : 40 + ts / 1000,
      day: cur.day,
      cover: cur.cover,
      pitch: (-0.24 * scrollY) / span,
    }
    if (sky && state.sky !== 'off') {
      if (sky.render(frame)) {
        if (state.sky !== 'on') setSky('on')
        latestFrame = frame
        frameListeners.forEach((listener) => listener(frame))
      } else setSky('off')
    }
  }
  function loop(ts: number) {
    if (disposed || document.hidden) return
    raf = requestAnimationFrame(loop)
    if (ts - lastDraw < 32) return
    if (lastDraw && frameCount < 20) {
      frameTotal += ts - lastDraw
      frameCount++
      if (frameCount === 20 && frameTotal / frameCount > 40 && !lowered) {
        lowered = true
        scale *= 0.5
        sky?.setScale(scale)
      }
    }
    lastDraw = ts
    draw(ts)
  }
  function requestDraw() {
    if (!reduced || disposed || document.hidden) return
    cancelAnimationFrame(raf)
    raf = requestAnimationFrame(draw)
  }
  function remeasure() {
    cancelAnimationFrame(measureRaf)
    measureRaf = requestAnimationFrame(() => {
      if (disposed) return
      measure()
      requestDraw()
    })
  }
  const onResize = () => {
    scale = Math.min(1, Math.max(0.5, 760 / innerWidth)) * (lowered ? 0.5 : 1)
    sky?.setScale(scale)
    remeasure()
  }
  const onVisibility = () => {
    cancelAnimationFrame(raf)
    lastDraw = 0
    if (!document.hidden) {
      measure()
      raf = requestAnimationFrame(reduced ? draw : loop)
    }
  }
  const onMotion = () => {
    reduced = media.matches
    root.dataset.motion = reduced ? 'off' : 'on'
    onVisibility()
  }
  const onLost = (event: Event) => {
    event.preventDefault()
    setSky('off')
  }
  const onRestored = () => {
    setSky('off')
  }
  canvas.addEventListener('webglcontextlost', onLost)
  canvas.addEventListener('webglcontextrestored', onRestored)
  window.addEventListener('scroll', requestDraw, { passive: true })
  window.addEventListener('resize', onResize)
  document.addEventListener('visibilitychange', onVisibility)
  media.addEventListener('change', onMotion)
  const observer = new ResizeObserver(remeasure)
  const main = root.querySelector('main')
  if (main) observer.observe(main)
  observer.observe(root)
  document.fonts.ready.then(() => {
    if (!disposed) remeasure()
  })
  measure()
  draw(0)
  if (!reduced) raf = requestAnimationFrame(loop)
  return {
    remeasure,
    dispose() {
      disposed = true
      cancelAnimationFrame(raf)
      cancelAnimationFrame(measureRaf)
      observer.disconnect()
      window.removeEventListener('scroll', requestDraw)
      window.removeEventListener('resize', onResize)
      document.removeEventListener('visibilitychange', onVisibility)
      media.removeEventListener('change', onMotion)
      canvas.removeEventListener('webglcontextlost', onLost)
      canvas.removeEventListener('webglcontextrestored', onRestored)
      sky?.dispose()
      latestFrame = undefined
      publish(initial)
    },
  }
}
