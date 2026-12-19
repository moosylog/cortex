<div align="center">

# 🛡️ CORTEX: Last Light

### Two hands. Two skies. Eight cities.

[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](#)
[![Vite](https://img.shields.io/badge/Vite-TypeScript-646CFF?style=for-the-badge&logo=vite&logoColor=white)](#)
[![Split Keyboards](https://img.shields.io/badge/Split_Keyboards-Ready-BC13FE?style=for-the-badge)](#)
[![Moosy Research](https://img.shields.io/badge/Moosy_Research-2026-00E5FF?style=for-the-badge)](#)

**A two-screen typing defence game that trains left and right hand independence<br>on split and columnar keyboards.**

<a href="https://moosylog.github.io/cortex/" target="_blank"><img src="https://img.shields.io/badge/🚀%20LAUNCH%20CORTEX-PLAY%20NOW-00FF66?style=for-the-badge" alt="Launch Cortex"></a>

[How to play](#-how-to-play) · [Warheads](#-know-your-enemy) · [Modes](#-modes-and-fair-play) · [Keyboards](#️-pick-your-keyboard) · [Stats](#-results-and-stats) · [Run locally](#-run-locally)

</div>

---

## 🧠 Why CORTEX

Moving to a Corne, Voyager or Glove80 usually costs you speed at first. Typing tests won't punish you for looking down, and they don't care which hand does the work. CORTEX does both.

| It trains | How |
|---|---|
| **Hand independence** | The left sky only shows left-hand letters, the right sky only right-hand ones. Each hand locks its own target. |
| **Blind accuracy** | A wrong key jams that hand for 0.7 s and breaks your combo. |
| **Alternation** | Switching hands builds your streak and charges SYNC. |
| **Real words** | Every third wave, the Mothership makes both hands spell one word. |
| **Your weak spots** | Weak keys and slow letter pairs come back more often. |

---

## 🚀 How to play

**Type a warhead's letters to blast it. Anything caught in the blast explodes too. Protect your cities.**

| Key | Action |
|:---:|---|
| `A`–`Z` | Lock on and fire |
| `Space` | SYNC pulse, when the purple bar is full |
| `Backspace` / `Esc` | Drop your current locks |
| `Tab` | Mute or unmute |
| `Enter` twice | End the run and see your report |

- 💥 **Chains:** each kill in a chain is worth more than the last. Let warheads bunch up, then pop the middle.
- 🌊 **Shockwave:** a chain of 5 or more hits the other sky.
- ⚡ **SYNC:** alternating hands charges the bar. The pulse clears both skies.
- 🏙️ **Cities:** four per side. Survivors pay a bonus after each wave, and every second wave rebuilds one. Lose all eight and it's over.

> [!TIP]
> The game starts gently, at 55% pace on wave 1, and reaches full pace on wave 7. Still too fast? Pick **Chill**.

---

## 👾 Know your enemy

| Warhead | From wave | What to do |
|---|:---:|---|
| **Standard** | 1 | Type it. |
| 🟡 **LINK pair** | 3 | Finish one, then its twin within 2.6 s for **RESONANCE**. |
| **Squad** | 3 | Three converge. Wait, then blast the middle. |
| 🟠 **DRILL** | 3 | A same-hand pair you find hard. Type it cleanly for a bonus. |
| 🟣 **MIRV** | 3 | Splits mid-fall. Hit it early. |
| 🔴 **DART** | 5 | Fast single letter. Hit it first. |

### 🛸 The Mothership

On **waves 3, 6, 9…**, once the sky is clear, a Mothership descends across both screens carrying a word. Type it in order as the letters jump between hands. Destroy it for a big bonus. If it lands, you lose **one city on each side**.

---

## 🔓 Key unlocks

| Wave | Keys in play |
|:---:|---|
| 1 | Home row, without the inner index column |
| 2 | Full home row |
| 3 | Home and top rows |
| 4+ | Everything, including letters on thumb or outer keys |

---

## 🏁 Modes and fair play

| Mode | What it is |
|---|---|
| **Endless** | Survive as long as you can. |
| **Timed** | Three minutes. |
| **Daily** | Three minutes, seeded from today's UTC date. |
| **Seeded** | Three minutes on a seed or challenge code you paste in. |

**Difficulty:** Chill, Normal, Hard or Adaptive (0.6× to 1.5×, re-tuned after each wave). In Daily and Seeded runs, Adaptive stays at a fixed speed.

**Built for comparing scores**
- The same playfield on every screen size, running on a fixed timestep.
- Daily and Seeded waves are generated up front, so frame rate and play style don't change them.
- 👻 **Ghost runs:** Timed, Daily and Seeded show your lead or deficit against your best run. Paused or abandoned runs don't set a ghost.
- Each seeded run ends with a challenge code: `CX2-...` (legacy `CX-...` codes are also supported).

> [!NOTE]
> Compare scores on the same board and layout. The code check catches typos, not cheating. Codes made with earlier versions now produce different waves.

---

## ⌨️ Pick your keyboard

The setup screen draws each board from its real geometry.

| Keyboard | Direct link |
|---|---|
| MoErgo Go60 | [`?kb=go60`](https://moosylog.github.io/cortex/?kb=go60) |
| MoErgo Glove80 | [`?kb=glove80`](https://moosylog.github.io/cortex/?kb=glove80) |
| Corne (42-key) | [`?kb=corne`](https://moosylog.github.io/cortex/?kb=corne) |
| Corne 3x5 / Sweep / Ferris | [`?kb=corne5`](https://moosylog.github.io/cortex/?kb=corne5) |
| ZSA Voyager | [`?kb=voyager`](https://moosylog.github.io/cortex/?kb=voyager) |
| Keychron Orca Echo | [`?kb=orca`](https://moosylog.github.io/cortex/?kb=orca) |
| ANSI 60% | [`?kb=ansi60`](https://moosylog.github.io/cortex/?kb=ansi60) |
| Simple 3×10 grid | [`?kb=grid`](https://moosylog.github.io/cortex/?kb=grid) |

`?keyboard=` and `?hw=` work too.

<details>
<summary><b>🖱️ Layouts, editor and keymap import</b></summary>

<br>

- **Built in:** QWERTY, Colemak, Colemak-DH and Dvorak.
- **Edit:** drag a key onto another to swap them, or tap two keys. Undo is available. Each half needs at least 4 letters.
- **Keymap JSON (ZMK-style):** layer 0 is read and mapped onto Go60, Glove80, Corne, Voyager, Orca Echo or Ferris/Sweep.
- **Board JSON:** add a board or update its geometry. Keys need `hand`, `row` and `col`.

</details>

---

## 🎆 Sound, effects and access

- Everything is synthesised in the browser. The soundtrack gains layers as SYNC charges.
- Keystroke sounds (off, click, beep), effects and stereo-by-hand are separate settings. The soundtrack follows **Effects**.
- Debris, burning ruins and a short freeze on big chains (not in Daily or Seeded).
- **Reduced motion** turns off shake, flashing, debris and freezes.
- **Colour-blind safe** swaps cyan/pink for blue/orange.

---

## 📈 Results and stats

- **Run report:** score, WPM, raw WPM, accuracy per hand, consistency, best chain and alternation streak.
- **WPM chart:** see exactly where a run fell apart.
- **Heatmap:** error rate drawn on your real board, for this run or all time.
- **Transitions to work on:** your worst same-finger, scissor and slow pairs.
- **History:** personal bests, recent runs and day streak.

Everything stays in your browser. Export or import it from the stats screen.

---

## 🛠️ Run locally

**Prerequisites:** Node.js 22+

```bash
npm install
npm run dev      # Start dev server on http://localhost:3000
npm run build    # Production build to dist/
npm test         # Run engine unit tests
```

---

<div align="center">

**No installs. No accounts. Runs completely in your browser.**

*Defend the cities.*

</div>
