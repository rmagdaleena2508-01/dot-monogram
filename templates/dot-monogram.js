/**
 * Dot Monogram, plain JavaScript version (no React, no build step).
 * Same engine as templates/DotMonogram.tsx. Original code: an independent
 * implementation inspired by the Dot Monogram on useplanes.com (no Planes code used).
 *
 * Usage:
 *   <div id="wordmark"></div>
 *   <script src="dot-monogram.js"></script>
 *   <script>
 *     const destroy = mountDotMonogram(document.getElementById('wordmark'), {
 *       text: 'Monogram',
 *       aspect: 4.6,
 *       resolution: 96,
 *       fontWeight: 700,
 *       font: 'Instrument Sans',
 *       gradient: ['var(--dot-0)', 'var(--dot-50)', 'var(--dot-100)'],
 *     })
 *   </script>
 *
 * Returns a destroy() function that stops the loop and removes listeners.
 */
;(function (global) {
  const MOTION_OFF = '(prefers-reduced-motion: reduce)'
  const BANDS = 32

  function mountDotMonogram(wrap, options) {
    const o = Object.assign(
      {
        text: 'Aa',
        aspect: 4.2, // width / height
        resolution: 120, // dots per row across the full width
        dotScale: 0.62, // dot radius as a share of half the spacing (0.1 to 1)
        inkColor: 'currentColor',
        gradient: null, // array of CSS colours, left edge of the dots to right edge
        font: 'Instrument Sans',
        fontWeight: 500,
        shimmer: true,
        interactive: true,
        floatAmplitude: 1.2, // px of idle drift for dots 11px apart; scales with spacing
        repelRadius: null, // px; default max(52% of height, 56)
        repelStrength: 3.8,
        pulseStrength: 2.8,
        showPulseRing: true,
        ariaLabel: null,
      },
      options || {}
    )

    wrap.style.aspectRatio = String(o.aspect)
    wrap.style.width = '100%'
    const canvas = document.createElement('canvas')
    canvas.setAttribute('role', 'img')
    canvas.setAttribute('aria-label', o.ariaLabel || o.text)
    canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none'
    wrap.appendChild(canvas)
    const ctx = canvas.getContext('2d')

    const motionQuery = window.matchMedia(MOTION_OFF)
    let still = motionQuery.matches

    let n = 0
    let hx = new Float32Array(0), hy = new Float32Array(0)
    let x = new Float32Array(0), y = new Float32Array(0)
    let vx = new Float32Array(0), vy = new Float32Array(0)
    let phase = new Float32Array(0)
    let bandOf = new Uint8Array(0)
    let w = 0, h = 0, spacing = 0, radius = 0
    let ink = '#141414'
    let fills = [], glints = []

    const pointer = { x: 0, y: 0, active: false }
    const pulses = []
    let raf = 0, visible = true, fontReady = false, cancelled = false
    let lastActivity = performance.now()

    const toRgb = (css) => {
      wrap.style.color = css
      const m = getComputedStyle(wrap).color.match(/\d+(\.\d+)?/g)
      return m ? m.slice(0, 3).map(Number) : [20, 20, 20]
    }
    const rgb = (c) => `rgb(${c.map(Math.round).join(', ')})`
    const lighten = (c) => c.map((v) => v + (255 - v) * 0.45)

    function resolveColors() {
      const base = toRgb(o.inkColor)
      const stops = o.gradient && o.gradient.length ? o.gradient.map(toRgb) : [base]
      wrap.style.color = o.inkColor
      fills = []
      glints = []
      for (let k = 0; k < BANDS; k++) {
        const t = stops.length === 1 ? 0 : ((k + 0.5) / BANDS) * (stops.length - 1)
        const i = Math.min(stops.length - 2, Math.floor(t))
        const c = stops.length === 1 ? stops[0] : stops[i].map((v, j) => v + (stops[i + 1][j] - v) * (t - i))
        fills.push(rgb(c))
        glints.push(rgb(lighten(c)))
      }
      ink = fills[Math.floor(BANDS / 2)]
    }

    function build() {
      const rect = wrap.getBoundingClientRect()
      w = rect.width
      h = rect.width / o.aspect
      if (w < 1) return
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      const cols = o.resolution // same grid on every screen
      spacing = w / cols
      const rows = Math.max(1, Math.round(h / spacing))
      radius = (spacing / 2) * Math.min(1, Math.max(0.1, o.dotScale))

      const off = document.createElement('canvas')
      off.width = cols
      off.height = rows
      const g = off.getContext('2d', { willReadFrequently: true })
      const family = `"${o.font}", ui-sans-serif, system-ui, sans-serif`
      g.font = `${o.fontWeight} 100px ${family}`
      const mt = g.measureText(o.text)
      const tw = mt.actualBoundingBoxLeft + mt.actualBoundingBoxRight
      const th = mt.actualBoundingBoxAscent + mt.actualBoundingBoxDescent
      const size = 100 * Math.min((cols * 0.98) / tw, (rows * 0.9) / th)
      g.font = `${o.fontWeight} ${size}px ${family}`
      const m2 = g.measureText(o.text)
      const bw = m2.actualBoundingBoxLeft + m2.actualBoundingBoxRight
      const bh = m2.actualBoundingBoxAscent + m2.actualBoundingBoxDescent
      g.fillStyle = '#000'
      g.textBaseline = 'alphabetic'
      g.fillText(o.text, (cols - bw) / 2 + m2.actualBoundingBoxLeft, (rows - bh) / 2 + m2.actualBoundingBoxAscent)
      const data = g.getImageData(0, 0, cols, rows).data

      const px = [], py = []
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (data[(r * cols + c) * 4 + 3] > 110) {
            px.push((c + 0.5) * spacing)
            py.push((r + 0.5) * spacing + (h - rows * spacing) / 2)
          }
        }
      }
      n = px.length
      hx = Float32Array.from(px); hy = Float32Array.from(py)
      x = Float32Array.from(px); y = Float32Array.from(py)
      vx = new Float32Array(n); vy = new Float32Array(n)
      phase = new Float32Array(n)
      for (let i = 0; i < n; i++) phase[i] = Math.random() * Math.PI * 2

      let minX = Infinity, maxX = -Infinity
      for (let i = 0; i < n; i++) { if (hx[i] < minX) minX = hx[i]; if (hx[i] > maxX) maxX = hx[i] }
      const span = Math.max(1, maxX - minX)
      bandOf = new Uint8Array(n)
      for (let i = 0; i < n; i++) bandOf[i] = Math.min(BANDS - 1, Math.floor(((hx[i] - minX) / span) * BANDS))
    }

    function dot(i) {
      ctx.moveTo(x[i] + radius, y[i])
      ctx.arc(x[i], y[i], radius, 0, Math.PI * 2)
    }

    function draw(now) {
      ctx.clearRect(0, 0, w, h)
      let bandPos = -1
      const idle = !pointer.active && pulses.length === 0 && now - lastActivity > 1200
      if (o.shimmer && !still && idle) bandPos = -0.3 * w + ((now % 5000) / 5000) * 1.6 * (w + h)
      const bandW = w * 0.08
      const inBand = (i) => bandPos > -1 && Math.abs(x[i] + y[i] * 0.6 - bandPos) < bandW

      for (let k = 0; k < BANDS; k++) {
        ctx.beginPath()
        let lit = false
        for (let i = 0; i < n; i++) {
          if (bandOf[i] !== k) continue
          if (inBand(i)) { lit = true; continue }
          dot(i)
        }
        ctx.fillStyle = fills[k]
        ctx.fill()
        if (lit) {
          ctx.beginPath()
          for (let i = 0; i < n; i++) if (bandOf[i] === k && inBand(i)) dot(i)
          ctx.fillStyle = glints[k]
          ctx.fill()
        }
      }

      if (o.showPulseRing) {
        for (const p of pulses) {
          const age = Math.max(0, now - p.start) / 1000
          ctx.strokeStyle = ink
          ctx.globalAlpha = Math.max(0, 1 - age / 1.1) * 0.3
          ctx.lineWidth = 1.5
          ctx.beginPath()
          ctx.arc(p.x, p.y, age * Math.hypot(w, h) * 0.45, 0, Math.PI * 2)
          ctx.stroke()
          ctx.globalAlpha = 1
        }
      }
    }

    let last = performance.now()
    function step(now) {
      const dt = Math.min(2, Math.max(0, now - last) / 16.667) // rAF time can lag performance.now()
      last = now
      const t = now / 1000
      const R = o.repelRadius != null ? o.repelRadius : Math.max(h * 0.52, 56)
      const R2 = R * R
      while (pulses.length && now - pulses[0].start > 1100) pulses.shift()
      const drift = o.floatAmplitude * (spacing / 11)

      let moving = 0
      for (let i = 0; i < n; i++) {
        let ax = (hx[i] + Math.sin(t * 0.7 + phase[i]) * drift - x[i]) * 0.055
        let ay = (hy[i] + Math.cos(t * 0.6 + phase[i] * 1.3) * drift - y[i]) * 0.055
        if (pointer.active) {
          const dx = x[i] - pointer.x, dy = y[i] - pointer.y
          const d2 = dx * dx + dy * dy
          if (d2 < R2 && d2 > 0.01) {
            const d = Math.sqrt(d2)
            const f = (1 - d / R) * o.repelStrength * 0.9
            ax += (dx / d) * f
            ay += (dy / d) * f
          }
        }
        for (const p of pulses) {
          const age = Math.max(0, now - p.start) / 1000
          const front = age * Math.hypot(w, h) * 0.45
          const dx = x[i] - p.x, dy = y[i] - p.y
          const d = Math.hypot(dx, dy) || 1
          const band = spacing * 4
          const offBy = Math.abs(d - front)
          if (offBy < band) {
            const f = (1 - offBy / band) * o.pulseStrength * 2.5 * (1 - age / 1.1)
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
      const settled = o.floatAmplitude === 0 && !o.shimmer && moving === 0 && !pointer.active && pulses.length === 0
      raf = visible && !still && !settled ? requestAnimationFrame(step) : 0
    }

    const start = () => {
      if (!raf && visible && !still && fontReady && !cancelled) {
        last = performance.now()
        raf = requestAnimationFrame(step)
      }
    }
    const stop = () => { cancelAnimationFrame(raf); raf = 0 }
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

    const local = (e) => {
      const r = canvas.getBoundingClientRect()
      return { x: e.clientX - r.left, y: e.clientY - r.top }
    }
    const onMove = (e) => {
      if (still || !o.interactive) return
      const p = local(e)
      pointer.x = p.x; pointer.y = p.y; pointer.active = true
      lastActivity = performance.now()
      start()
    }
    const onLeave = () => { pointer.active = false; lastActivity = performance.now() }
    const onDown = (e) => {
      if (still || !o.interactive) return
      const p = local(e)
      pulses.push({ x: p.x, y: p.y, start: performance.now() })
      if (e.pointerType !== 'mouse') {
        pointer.x = p.x; pointer.y = p.y; pointer.active = true // a finger pushes while it is down
        try { canvas.setPointerCapture(e.pointerId) } catch (_) { /* pointer already gone */ }
      }
      lastActivity = performance.now()
      start()
    }
    const onUp = (e) => { if (e.pointerType !== 'mouse') onLeave() }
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
    const ro = new ResizeObserver(rebuild)
    ro.observe(wrap)
    const io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; visible ? start() : stop() })
    io.observe(wrap)

    // wait for the real font so the dots never re-shape after it loads
    document.fonts.load(`${o.fontWeight} 100px "${o.font}"`).catch(() => undefined).finally(() => {
      if (cancelled) return
      fontReady = true
      rebuild()
    })

    return function destroy() {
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
      canvas.remove()
    }
  }

  global.mountDotMonogram = mountDotMonogram
})(window)
