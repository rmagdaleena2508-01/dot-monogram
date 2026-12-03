# Engine notes

Why the templates look the way they do. Every rule in `SKILL.md` comes from
something that went wrong during the first real build, a portfolio footer wordmark.

## How it works

1. **Sample the text.** Draw the text on a tiny offscreen canvas at one pixel per
   dot (columns = `resolution`, rows = height / spacing). Fit it with the
   `measureText` actualBoundingBox values: 98% of the width, 90% of the height, centred.
2. **Make dots.** Read the alpha channel back. Every pixel with alpha above 110
   becomes a dot at the centre of its cell.
3. **Physics**, per dot, each frame (`dt` normalised to 60fps):
   - Spring to home, plus a tiny sine drift: `a = (target - pos) * 0.055`
   - Cursor push inside radius R: `a += dir * (1 - d/R) * repelStrength * 0.9`
   - Pulse wavefront: speed = `hypot(w, h) * 0.45` px/s, band = 4 × spacing,
     push = `(1 - off/band) * pulseStrength * 2.5 * (1 - age/1.1)`, life 1.1s
   - Damping: `v = (v + a*dt) * 0.86^dt`
4. **Draw in batches.** One path per colour band (32 bands with a gradient, 1 without),
   never one fill per dot.
5. **Shimmer.** A diagonal band (`x + 0.6*y`) sweeps across every 5 seconds while
   idle. Dots inside it are drawn 45% closer to white.
6. **Stay cheap.** The loop parks itself off screen (IntersectionObserver). It also
   parks when nothing moves, if drift and shimmer are both off. Device pixel ratio
   is capped at 2. A ResizeObserver rebuilds the grid when the width changes.

## Bugs already fixed (keep these fixes)

| Problem | Cause | Fix |
|---|---|---|
| Letters looked thin, strokes 1 to 2 dots wide | Weight 500 at 120 columns | Weight 700 at 96 columns gives 3-dot strokes. Load that weight in the font link. |
| Empty bands above and below the word | A square canvas does not fit a wide word | `aspect` prop. Canvas height = width / aspect. |
| One tap froze the whole animation | The requestAnimationFrame timestamp can be a few ms *behind* `performance.now()` taken in the event. Pulse age went negative, so the ring radius went negative, `arc()` threw, and the loop died. | Clamp both: `age = max(0, now - start)` and `dt = max(0, now - last)`. |
| The ripple felt weak | The wave moved at 0.9 × diagonal per second, so each dot got only about 5 frames of push | Speed 0.45 × diagonal per second, push × 2.5 |
| A finger did nothing on phones | Touch has no hover | On a touch `pointerdown`, make the pointer active and send a pulse. `pointerup` and `pointercancel` release it. `touch-action: none` on the canvas. |
| `setPointerCapture` threw and skipped `start()` | Some browsers and synthetic events have no active pointer | Wrap the capture in try/catch. It is best effort. |
| Phones looked messy next to the laptop | (a) Fewer columns on phones gave only 16 rows, so curves broke up. (b) A fixed 1.2px drift was 11% of an 11px gap on a laptop but 26% of a 4.65px gap on a phone. | Same column count on every screen. Drift = `floatAmplitude * spacing / 11`, so it stays near 11% of the gap. |
| Scattered dots changed colour | Colour came from the dot's current position | Colour comes from the dot's *home* x, across the dots' own left and right edges (not the canvas edges). |
| CSS variables did not work as colours | Canvas cannot read `var(--x)` | Resolve every colour with getComputedStyle on a hidden element. Remount the component (for example `key={theme}`) when the theme changes. |
| Pale end of a gradient vanished | #EAC08C on #F4F2EE is only 1.5:1 | Darken the stop in the same hue until it reaches 3:1. In that build, #D38D5C became #B76831 and #EAC08C became #C27B23. |

## How to test it

- **Colours:** sample canvas pixels at 6%, 30%, 50%, 72% and 93% of the width and
  compare them with the stops.
- **Still mode:** emulate `prefers-reduced-motion`, draw, wait 800ms and count the
  changed pixels. The count must be 0.
- **Phone:** at 375px wide, check `scrollWidth == clientWidth`. Simulate touch with
  `new PointerEvent('pointerdown', { pointerType: 'touch', pointerId: 7 })`.
- **Timing:** a hidden browser tab throttles animation frames, which makes timing
  tests meaningless. Take screenshots right after an event instead, and judge
  speed on a real device.
