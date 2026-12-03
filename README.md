<div align="center">

# Dot Monogram

**A Claude skill that turns any word into dots you can push around.**

The dots drift, move out of the way of your cursor or finger, and ripple out from a tap.

[![License: MIT](https://img.shields.io/badge/license-MIT-black.svg)](LICENSE)
[![Claude Skill](https://img.shields.io/badge/Claude-Skill-D97757.svg)](SKILL.md)
![Dependencies: none](https://img.shields.io/badge/dependencies-none-2B7A55.svg)
![React or plain JS](https://img.shields.io/badge/works%20with-React%20%7C%20plain%20HTML-1A5FD0.svg)

**[Try the live demo →](https://rmagdaleena2508-01.github.io/dot-monogram/examples/)**

<a href="https://rmagdaleena2508-01.github.io/dot-monogram/examples/"><img src="assets/preview.png" alt="The word Monogram drawn as a grid of dots, fading from dark brown on the left to light gold on the right" width="100%"></a>

</div>

## What it does

You ask Claude for a dot monogram. Claude reads this skill, picks the right template
for your project, puts your text and colours in, and checks the result. You get:

- **Text drawn as dots** on a canvas, from any font you load.
- **Cursor and touch.** Dots move away from the cursor or a finger and spring back home.
- **Tap ripple.** A click or tap sends a ring through the dots.
- **Gradients.** Colours fade left to right, and each dot keeps its colour when it moves.
- **Shimmer.** A soft glint crosses the dots every few seconds.
- **Reduced motion.** People who turn motion off see the same dots, perfectly still.

## Who can use it

Anyone. It is MIT licensed, so you can use it in personal, client and paid work.

| You use | How it works for you |
|---|---|
| **Claude Code** (terminal, desktop app, IDE) | Install the skill and ask for a dot monogram. Claude does the rest. |
| **Claude.ai** | Upload the skill and ask for it in chat. |
| **Claude Agent SDK** | Put the folder in your agent's skills directory. |
| **No AI at all** | Copy a file from [`templates/`](templates) into your site. |

## Where to use it

- Your name in a portfolio footer or under a "Let's talk" section
- A logo letter or monogram in a hero
- A product name on a landing page or launch page
- A 404 page, an event page, or anywhere a word should feel alive

It works in **React** (Vite, Next.js and others) and in **plain HTML** with no build step.

## Install

**Claude Code, for all your projects:**

```bash
git clone https://github.com/rmagdaleena2508-01/dot-monogram ~/.claude/skills/dot-monogram
```

**Claude Code, for one project** (run this in the project folder):

```bash
git clone https://github.com/rmagdaleena2508-01/dot-monogram .claude/skills/dot-monogram
```

**With the skills CLI:**

```bash
npx skills add rmagdaleena2508-01/dot-monogram
```

**Claude.ai:** download this repo as a ZIP and upload it in the Skills section of your settings. Skills must be turned on for your account.

## How to use it

Ask in plain words. For example:

> Add a dot monogram of my name under the contact section.

> Make the footer logo a dotted "A" that scatters on hover.

> Draw "Launch Week" in dots with a blue-to-purple gradient.

Type `/dot-monogram` in Claude Code to call the skill directly. Claude asks only for
what it can't work out from your request and your code. It then follows the steps
and checklist in [`SKILL.md`](SKILL.md).

### Without Claude

**React:**

```tsx
import { DotMonogram } from './components/DotMonogram'

<DotMonogram
  text="Monogram"
  aspect={3.7}
  resolution={96}
  fontWeight={700}
  gradient={['#24160F', '#A45631', '#C27B23']}
/>
```

**Plain HTML:**

```html
<div id="wordmark"></div>
<script src="dot-monogram.js"></script>
<script>
  const destroy = mountDotMonogram(document.getElementById('wordmark'), {
    text: 'Monogram',
    aspect: 3.7,
    resolution: 96,
    fontWeight: 700,
    gradient: ['#24160F', '#A45631', '#C27B23'],
  })
</script>
```

Load the font weight you draw with (for example Instrument Sans 700). The
dots wait for the font, so they never change shape after it loads.

## Options

| Option | Default | What it does |
|---|---|---|
| `text` | `'Aa'` | The word or letters to draw. |
| `aspect` | `4.2` | Width divided by height. Use about 1 for one or two letters. |
| `resolution` | `120` | Dots per row. Keep it the same on every screen. |
| `fontWeight` | `500` | 700 gives strokes about 3 dots wide. |
| `font` | `'Instrument Sans'` | Any font family that is loaded on the page. |
| `inkColor` | `currentColor` | One colour for all dots. Takes `var(--token)` too. |
| `gradient` | none | Colour stops, left to right. Takes `var(--token)` too. |
| `dotScale` | `0.62` | Dot size. 1 means the dots touch. |
| `floatAmplitude` | `1.2` | Idle drift. 0 keeps the dots still. |
| `repelRadius` | auto | Size of the push around the cursor, in px. |
| `repelStrength` | `3.8` | How hard the cursor pushes. |
| `pulseStrength` | `2.8` | How hard a tap pushes. |
| `shimmer` | `true` | The soft glint every 5 seconds. |
| `interactive` | `true` | Set to false for a still logo. |
| `ariaLabel` | the text | What screen readers say. |

## Try the demo

Open the **[live demo](https://rmagdaleena2508-01.github.io/dot-monogram/examples/)**, or open [`examples/index.html`](examples/index.html) in a
browser. You can type any word and play with it. It follows your system's light or dark mode.

## What's inside

```
dot-monogram/
├── SKILL.md                  The instructions Claude follows
├── references/
│   └── engine-notes.md       How the engine works, and every bug already fixed
├── templates/
│   ├── DotMonogram.tsx       React component
│   └── dot-monogram.js       Plain JavaScript, mountDotMonogram(el, options)
├── examples/
│   └── index.html            Live demo
└── assets/
    └── preview.png
```

## Good to know

- **Accessible.** The canvas has a text label, and motion turns off for `prefers-reduced-motion`.
- **Light on the browser.** The animation pauses off screen, draws dots in batches, and caps pixel density at 2×.
- **Touch.** A drag that starts on the dots pushes them instead of scrolling the page.
  Keep the monogram a sensible height on phones.
- **Contrast.** Give every gradient colour at least 3:1 contrast against the background.
  The skill checks this for you.

## Credits

Inspired by the Dot Monogram component from [Planes](https://useplanes.com/components/dot-monogram).
This is an independent, clean-room version, built from watching how the public demo behaves.
It contains no Planes code.

## License

[MIT](LICENSE)
