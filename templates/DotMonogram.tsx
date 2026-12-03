import { useEffect, useRef } from 'react'

/**
 * Text drawn as a grid of dots. The dots drift a little, move away from the
 * cursor, and a tap sends a ring-shaped push through them. Original code: an
 * independent implementation inspired by the Dot Monogram on useplanes.com
 * (no Planes code used). From the dot-monogram skill:
 * https://github.com/rmagdaleena2508-01/dot-monogram
 *
 * Works with a mouse and with a finger: drag across the dots to push them,
 * tap to send a ring. Motion is off only for prefers-reduced-motion: those
 * visitors get the same dots, standing still.
 */
type Props = {
  text: string
  /** Width / height of the canvas. The text is fitted inside it. */
  aspect?: number
  /** Dots per row across the full width. */
  resolution?: number
  /** Dot radius as a share of half the dot spacing (0.1 to 1). */
  dotScale?: number
  /** Any CSS colour, including var(--token). */
  inkColor?: string
  /** Colour stops, spread evenly from the left edge of the dots to the right. Overrides inkColor for the dots. */
  gradient?: string[]
  font?: string
  fontWeight?: number
  shimmer?: boolean
  interactive?: boolean
  /** Idle drift in px for dots 11px apart; it shrinks with the dots on small screens. 0 keeps them still until touched. */
  floatAmplitude?: number
  /** Cursor / finger reach in px. Defaults to 52% of the canvas height, at least 56px. */
  repelRadius?: number
  repelStrength?: number
  pulseStrength?: number
  showPulseRing?: boolean
  ariaLabel?: string
  className?: string
}

type Pulse = { x: number; y: number; start: number }

const MOTION_OFF = '(prefers-reduced-motion: reduce)'

export function DotMonogram({
  text,
  aspect = 4.2,
  resolution = 120,
  dotScale = 0.62,
  inkColor = 'currentColor',
  gradient,
  font = 'Instrument Sans',
  fontWeight = 500,
  shimmer = true,
  interactive = true,
  floatAmplitude = 1.2,
  repelRadius,
  repelStrength = 3.8,
  pulseStrength = 2.8,
  showPulseRing = true,
  ariaLabel,
  className,
}: Props) {
  const wrapRef = useRef<HTMLDivElement>(null)
  // stable dependency for the colour stops array
  const gradientKey = gradient ? gradient.join('|') : 'none'
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const wrap = wrapRef.current
    const canvas = canvasRef.current
    if (!wrap || !canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const motionQuery = window.matchMedia(MOTION_OFF)
    let still = motionQuery.matches

    // dot state
    let n = 0
    let hx = new Float32Array(0), hy = new Float32Array(0)
    let x = new Float32Array(0), y = new Float32Array(0)
    let vx = new Float32Array(0), vy = new Float32Array(0)
    let phase = new Float32Array(0)
    let w = 0, h = 0, spacing = 0, radius = 0
    let ink = '#141414'
    // colour bands: each dot keeps the colour of its resting x position
    const BANDS = 32
    let fills: string[] = []
    let glints: string[] = []
    let bandOf = new Uint8Array(0)

    const pointer = { x: 0, y: 0, active: false }
    const pulses: Pulse[] = []
    let raf = 0
    let visible = true
    let fontReady = false
    let lastActivity = performance.now()

    const toRgb = (css: string) => {
      wrap.style.color = css
      const m = getComputedStyle(wrap).color.match(/\d+(\.\d+)?/g)
      return m ? m.slice(0, 3).map(Number) : [20, 20, 20]
    }
    const rgb = (c: number[]) => `rgb(${c.map(Math.round).join(', ')})`
    const lighten = (c: number[]) => c.map((v) => v + (255 - v) * 0.45)

    const resolveColors = () => {
      const base = toRgb(inkColor)
      const stops = gradient && gradient.length ? gradient.map(toRgb) : [base]
      wrap.style.color = inkColor
      fills = []
      glints = []
      for (let k = 0; k < BANDS; k++) {
        const t = stops.length === 1 ? 0 : ((k + 0.5) / BANDS) * (stops.length - 1)
        const i = Math.min(stops.length - 2, Math.floor(t))
        const c = stops.length === 1 ? stops[0] : stops[i].map((v, j) => v + (stops[i + 1][j] - v) * (t - i))
        fills.push(rgb(c))
        glints.push(rgb(lighten(c)))
      }
      // the pulse ring uses the middle of the range
      ink = fills[Math.floor(BANDS / 2)]
    }

    const build = () => {
      const rect = wrap.getBoundingClientRect()
      w = rect.width
      h = rect.width / aspect
      if (w < 1) return
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      // same grid on every screen, so small screens keep enough rows to draw the letters
      const cols = resolution
      spacing = w / cols
      const rows = Math.max(1, Math.round(h / spacing))
      radius = (spacing / 2) * Math.min(1, Math.max(0.1, dotScale))

      // draw the text small, one pixel per dot, and read it back
      const off = document.createElement('canvas')
      off.width = cols
      off.height = rows
      const o = off.getContext('2d', { willReadFrequently: true })
      if (!o) return
      const probe = 100
      o.font = `${fontWeight} ${probe}px "${font}", ui-sans-serif, system-ui, sans-serif`
      const mt = o.measureText(text)
      const tw = mt.actualBoundingBoxLeft + mt.actualBoundingBoxRight
      const th = mt.actualBoundingBoxAscent + mt.actualBoundingBoxDescent
      const fit = Math.min((cols * 0.98) / tw, (rows * 0.9) / th)
      const size = probe * fit
      o.font = `${fontWeight} ${size}px "${font}", ui-sans-serif, system-ui, sans-serif`
      const m2 = o.measureText(text)
      const bw = m2.actualBoundingBoxLeft + m2.actualBoundingBoxRight
      const bh = m2.actualBoundingBoxAscent + m2.actualBoundingBoxDescent
      o.fillStyle = '#000'
      o.textBaseline = 'alphabetic'
      o.fillText(text, (cols - bw) / 2 + m2.actualBoundingBoxLeft, (rows - bh) / 2 + m2.actualBoundingBoxAscent)
      const data = o.getImageData(0, 0, cols, rows).data

      const px: number[] = []
      const py: number[] = []
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (data[(r * cols + c) * 4 + 3] > 110) {
            px.push((c + 0.5) * spacing)
            py.push((r + 0.5) * spacing + (h - rows * spacing) / 2)
          }
        }
      }
      n = px.length
      hx = Float32Array.from(px)
      hy = Float32Array.from(py)
      x = Float32Array.from(px)
      y = Float32Array.from(py)
      vx = new Float32Array(n)
      vy = new Float32Array(n)
      phase = new Float32Array(n)
      for (let i = 0; i < n; i++) phase[i] = Math.random() * Math.PI * 2

      // which colour band each dot belongs to, from the dots' own left and right edges
      let minX = Infinity, maxX = -Infinity
      for (let i = 0; i < n; i++) { if (hx[i] < minX) minX = hx[i]; if (hx[i] > maxX) maxX = hx[i] }
      const span = Math.max(1, maxX - minX)
      bandOf = new Uint8Array(n)
      for (let i = 0; i < n; i++) bandOf[i] = Math.min(BANDS - 1, Math.floor(((hx[i] - minX) / span) * BANDS))
    }

    const draw = (now: number) => {
      ctx.clearRect(0, 0, w, h)

      // shimmer: a soft diagonal band that sweeps across every 5s while idle
      let bandPos = -1
      const idle = !pointer.active && pulses.length === 0 && now - lastActivity > 1200
      if (shimmer && !still && idle) {
        const cycle = 5000
        const p = (now % cycle) / cycle
        bandPos = -0.3 * w + p * 1.6 * (w + h)
      }
      const bandW = w * 0.08

      // one path per colour band, plus one for glinting dots in that band
      for (let k = 0; k < BANDS; k++) {
        ctx.beginPath()
        let lit = false
        for (let i = 0; i < n; i++) {
          if (bandOf[i] !== k) continue
          if (bandPos > -1) {
            const d = x[i] + y[i] * 0.6 - bandPos
            if (d > -bandW && d < bandW) { lit = true; continue }
          }
          ctx.moveTo(x[i] + radius, y[i])
          ctx.arc(x[i], y[i], radius, 0, Math.PI * 2)
        }
        ctx.fillStyle = fills[k]
        ctx.fill()
        if (lit) {
          ctx.beginPath()
          for (let i = 0; i < n; i++) {
            if (bandOf[i] !== k) continue
            const d = x[i] + y[i] * 0.6 - bandPos
            if (d > -bandW && d < bandW) {
              ctx.moveTo(x[i] + radius, y[i])
              ctx.arc(x[i], y[i], radius, 0, Math.PI * 2)
            }
          }
          ctx.fillStyle = glints[k]
          ctx.fill()
        }
      }

      if (showPulseRing) {
        for (const p of pulses) {
          const age = Math.max(0, now - p.start) / 1000
          const r = age * Math.hypot(w, h) * 0.45
          const a = Math.max(0, 1 - age / 1.1)
          ctx.strokeStyle = ink
          ctx.globalAlpha = a * 0.3
          ctx.lineWidth = 1.5
          ctx.beginPath()
          ctx.arc(p.x, p.y, r, 0, Math.PI * 2)
          ctx.stroke()
          ctx.globalAlpha = 1
        }
      }
    }

    let last = performance.now()
    const step = (now: number) => {
      // rAF time can sit a few ms behind performance.now(); never step backwards
      const dt = Math.min(2, Math.max(0, now - last) / 16.667)
      last = now
      const t = now / 1000
      // a fingertip needs a bigger reach than a cursor on small canvases
      const R = repelRadius ?? Math.max(h * 0.52, 56)
      const R2 = R * R

      // drop finished pulses
      while (pulses.length && now - pulses[0].start > 1100) pulses.shift()

      // wobble is a share of the dot spacing, so it looks the same on a phone and a laptop
      const drift = floatAmplitude * (spacing / 11)
      let moving = 0
      for (let i = 0; i < n; i++) {
        const tx = hx[i] + Math.sin(t * 0.7 + phase[i]) * drift
        const ty = hy[i] + Math.cos(t * 0.6 + phase[i] * 1.3) * drift
        let ax = (tx - x[i]) * 0.055
        let ay = (ty - y[i]) * 0.055

        if (pointer.active) {
          const dx = x[i] - pointer.x
          const dy = y[i] - pointer.y
          const d2 = dx * dx + dy * dy
          if (d2 < R2 && d2 > 0.01) {
            const d = Math.sqrt(d2)
            const f = (1 - d / R) * repelStrength * 0.9
            ax += (dx / d) * f
            ay += (dy / d) * f
          }
        }

        for (const p of pulses) {
          const age = Math.max(0, now - p.start) / 1000
          const front = age * Math.hypot(w, h) * 0.45
          const dx = x[i] - p.x
          const dy = y[i] - p.y
          const d = Math.hypot(dx, dy) || 1
          const band = spacing * 4
          const off = Math.abs(d - front)
          if (off < band) {
            const f = (1 - off / band) * pulseStrength * 2.5 * (1 - age / 1.1)
            ax += (dx / d) * f
            ay += (dy / d) * f
          }
        }

        vx[i] = (vx[i] + ax * dt) * Math.pow(0.86, dt)
        vy[i] = (vy[i] + ay * dt) * Math.pow(0.86, dt)
        x[i] += vx[i] * dt
        y[i] += vy[i] * dt
        if (Math.abs(vx[i]) + Math.abs(vy[i]) > 0.02) moving++
      }

      draw(now)

      const settled = floatAmplitude === 0 && !shimmer && moving === 0 && !pointer.active && pulses.length === 0
      if (visible && !still && !settled) raf = requestAnimationFrame(step)
      else raf = 0
    }

    const start = () => {
      if (!raf && visible && !still && fontReady) {
        last = performance.now()
        raf = requestAnimationFrame(step)
      }
    }
    const stop = () => {
      cancelAnimationFrame(raf)
      raf = 0
    }

    const drawStill = () => {
      for (let i = 0; i < n; i++) { x[i] = hx[i]; y[i] = hy[i]; vx[i] = 0; vy[i] = 0 }
      draw(performance.now())
    }

    const rebuild = () => {
      if (!fontReady) return
      resolveColors()
      build()
      if (still) drawStill()
      else { draw(performance.now()); start() }
    }

    // events
    const local = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect()
      return { x: e.clientX - r.left, y: e.clientY - r.top }
    }
    const onMove = (e: PointerEvent) => {
      if (still || !interactive) return
      const p = local(e)
      pointer.x = p.x
      pointer.y = p.y
      pointer.active = true
      lastActivity = performance.now()
      start()
    }
    const onLeave = () => {
      pointer.active = false
      lastActivity = performance.now()
    }
    const onDown = (e: PointerEvent) => {
      if (still || !interactive) return
      const p = local(e)
      pulses.push({ x: p.x, y: p.y, start: performance.now() })
      if (e.pointerType !== 'mouse') {
        // a finger has no hover: it pushes dots while it is down, like a cursor
        pointer.x = p.x
        pointer.y = p.y
        pointer.active = true
        // keep getting moves if the finger slides off the canvas; best effort only
        try { canvas.setPointerCapture(e.pointerId) } catch { /* pointer already gone */ }
      }
      lastActivity = performance.now()
      start()
    }
    const onUp = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') onLeave()
    }
    canvas.addEventListener('pointermove', onMove)
    canvas.addEventListener('pointerleave', onLeave)
    canvas.addEventListener('pointerdown', onDown)
    canvas.addEventListener('pointerup', onUp)
    canvas.addEventListener('pointercancel', onUp)

    const onMotionChange = () => {
      still = motionQuery.matches
      if (still) { stop(); pointer.active = false; pulses.length = 0; drawStill() } else start()
    }
    motionQuery.addEventListener('change', onMotionChange)

    const ro = new ResizeObserver(() => rebuild())
    ro.observe(wrap)

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if (visible) start()
      else stop()
    })
    io.observe(wrap)

    // wait for the real font so the dots never re-shape after load
    let cancelled = false
    document.fonts.load(`${fontWeight} 100px "${font}"`).catch(() => undefined).finally(() => {
      if (cancelled) return
      fontReady = true
      rebuild()
    })

    return () => {
      cancelled = true
      stop()
      ro.disconnect()
      io.disconnect()
      motionQuery.removeEventListener('change', onMotionChange)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerleave', onLeave)
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointerup', onUp)
      canvas.removeEventListener('pointercancel', onUp)
    }
  }, [text, aspect, resolution, dotScale, inkColor, gradientKey, font, fontWeight, shimmer, interactive, floatAmplitude, repelRadius, repelStrength, pulseStrength, showPulseRing])

  return (
    <div ref={wrapRef} className={className} style={{ aspectRatio: String(aspect), width: '100%' }}>
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={ariaLabel ?? text}
        style={{ display: 'block', width: '100%', height: '100%', touchAction: 'none' }}
      />
    </div>
  )
}
