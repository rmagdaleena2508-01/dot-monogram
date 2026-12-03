---
name: dot-monogram
description: Build an interactive "dot monogram". A word, name, logo letter or wordmark is drawn as a grid of dots on a canvas. The dots drift softly, scatter away from the cursor or a dragging finger, and ripple out from a tap, with an optional left-to-right colour gradient and shimmer. Use when the user asks for a dot monogram, a dotted, halftone or particle wordmark or name, "text made of dots", an interactive footer name, or a logo hero made of dots, in React or plain HTML. Ships ready templates (React .tsx and plain .js) plus notes on every tuning number and bug fix.
license: MIT
---

# Dot Monogram

Text drawn as dots that react to the cursor and to touch. Two ready templates:

- `templates/DotMonogram.tsx`: React component (Vite, Next.js, any styling).
- `templates/dot-monogram.js`: plain JS, `mountDotMonogram(el, options)`, for static HTML.

Both templates have no dependencies. Read `references/engine-notes.md` once before
changing the engine. It explains every number and the bugs already fixed. Do not
"simplify" those fixes away.

## Rules

- This is original code. If the user asks to copy a paid or licensed component
  "exactly", explain that you will match the behaviour with these templates instead
  of copying its source or shipped bundle.
- Never type the user's licence keys or tokens. They run key commands themselves.

## Steps

1. **Ask only what you cannot infer** from the request or the codebase: the text,
   where it goes (which section), the colour (one ink colour or gradient stops),
   the font and weight, and whether the site turns motion off on phones.
2. **Pick the template** by stack. React: copy `DotMonogram.tsx` to
   `src/components/`. Static HTML: copy `dot-monogram.js` next to the page.
   Don't move a static site to React just for this.
3. **Tokens first.** Put the colours in the site's existing `:root` tokens
   (for example `--dot-0 … --dot-100`) and pass `var(--token)` strings. The engine
   resolves them with getComputedStyle. Keep raw hex out of the markup.
4. **Load the font weight you draw with** (usually 700) in the page's font link.
   The engine waits for `document.fonts.load(...)` before it samples, so the dots
   never change shape after the font loads.
5. **Place it** inside the page's normal container. The `aspect` prop reserves the
   space (CSS aspect-ratio), so the layout does not shift.
6. **Tune** with the table below, then run the checklist.
7. **Report honestly**: what you checked, and that motion *feel* needs a real screen.

## Starting values

| Prop | Default | Good for a wordmark | Notes |
|---|---|---|---|
| `aspect` | 4.2 | 4.6 for a 10-letter word | Width / height. About 1 for one or two letters. Too tall leaves empty bands. |
| `resolution` | 120 | 96 | Dots per row. Keep it the same on every screen. Needs about 20 rows or more (rows ≈ resolution / aspect), or curves break up. |
| `fontWeight` | 500 | 700 | Aim for strokes 3 dots wide. |
| `dotScale` | 0.62 | 0.62 | 1 means the dots touch. |
| `floatAmplitude` | 1.2 | 1.2 | Pixels of drift at 11px spacing. Scales with spacing, so drift stays near 11% of the gap. 0 means still. |
| `repelRadius` | max(52% of height, 56px) | default | The 56px floor is about one fingertip. |
| `repelStrength` | 3.8 | 3.8 | Higher makes a bigger hole under the cursor. |
| `pulseStrength` | 2.8 | 2.8 | How hard a tap pushes. The ring travels at 0.45 × the canvas diagonal per second. |
| `gradient` | none | 3 to 5 stops | Spread across the dots' own left and right edges. Each dot keeps its colour when scattered. |
| `shimmer` | true | true | A diagonal glint every 5 seconds while idle. |

## Behaviour to match

- **Rest:** a square grid of equal solid dots with a faint drift.
- **Mouse:** dots inside the radius get pushed out and pile up at its edge. They spring home with a slight overshoot in about 1 second.
- **Tap or click:** a faint ring grows from the point and pushes the dots at its edge outward.
- **Touch:** a finger pushes like a cursor and sends a ring, a drag keeps pushing, and lifting the finger lets the dots spring back. The canvas has `touch-action: none`, so a drag that starts on it does not scroll the page. Tell the user this.
- **`prefers-reduced-motion`:** the same dots, fully still, with no active listeners.
- **Cost:** the loop pauses off screen, device pixel ratio is capped at 2, and there is one batched path per colour band.

## Contrast check

Every gradient stop needs at least 3:1 contrast against the background. Pale stops
(for example #EAC08C on #F4F2EE, 1.5:1) disappear on a light page, and very dark
stops disappear on a dark one. When a stop fails, darken or lighten it in the same
hue until it passes, and keep the original value in a comment. In dark mode, give
the dark stops lighter values.

## Checklist before calling it done

- [ ] Type-check and build pass, with no console errors on a fresh load.
- [ ] Laptop (1440px): letters are crisp, strokes are about 3 dots, no empty bands.
- [ ] Phone (375px): same grid, 20 rows or more, no sideways scroll (`scrollWidth == clientWidth`).
- [ ] Colours: sample canvas pixels across the width and compare them with the stops.
- [ ] Hover: screenshot while the pointer rests and look for the hole and the piled ring.
- [ ] Tap: dispatch `pointerdown`, then screenshot right away. Look for the ring and cleared dots, and make sure no `arc` negative-radius error appears.
- [ ] Touch: send `new PointerEvent('pointerdown', { pointerType: 'touch', pointerId: 7 })`, then `pointermove`, then `pointerup`.
- [ ] Reduced motion: the dots are drawn, and 0 pixels change over 800ms.
- [ ] If the browser tab is hidden, animation frames are throttled. Don't trust timing numbers, and ask the user to judge speed on a real device.
