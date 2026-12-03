<sup>AI generated</sup>
<div align="center">

# CORTEX: Last Light
**Two hands. Two skies. Eight cities.**

[![HTML5](https://img.shields.io/badge/HTML5-Single_File-E34F26?style=for-the-badge&logo=html5&logoColor=white)](#)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-0-00FF66?style=for-the-badge)](#)
[![Split Keyboards](https://img.shields.io/badge/Split_Keyboards-Ready-BC13FE?style=for-the-badge)](#)
[![Moosy Research](https://img.shields.io/badge/Moosy_Research-2026-00E5FF?style=for-the-badge)](#)

*A two-screen typing defence game that trains left-right hand independence on split and columnar keyboards.*

<br>

<a href="https://moosylog.github.io/cortex/" target="_blank">
  <img
    src="https://img.shields.io/badge/🚀%20LAUNCH%20CORTEX-PLAY%20NOW-00FF66?style=for-the-badge"
    alt="Launch Cortex"
  />
</a>

<br><br>

</div>

---

## 📊 Why Most Typing Practice Fails

You don't master a split ergonomic keyboard by typing linear sentences on a single screen.

Static typing tests let you plateau. They don't punish looking at your hands, and they don't care which hand does the work. Moving to a columnar split board like a Corne, Voyager or Glove80 usually costs you speed at first, and getting it back takes active muscle-memory rewiring, not passive repetition.

- Linear reading = poor peripheral awareness
- Unbalanced hand usage = typing bottlenecks
- Static practice = panic under real-world pressure

CORTEX wraps the practice in a game with consequences, so you stop looking down and start trusting your hands.

---

## 🧠 What This Game Trains

CORTEX is a typing trainer disguised as an arcade defence game.

- **Two screens, two hands.** The left screen only ever shows letters from your left hand, the right screen only from your right. Each hand locks its own target, so you work both skies at once.
- **Blind accuracy.** A wrong key jams that hand for 0.7 seconds, leaves that sky defenceless and breaks your combo.
- **Alternation.** Switching hands builds your alternation streak, and a high streak and combo make your blasts bigger.
- **Your weak keys.** The game tracks your accuracy per key and spawns your weakest letters more often.

You are not just typing. You are **severing the mental dependency between your left and right hands.**

---

## 🚀 How It Works

Warheads fall toward your cities. **Type a warhead's letters to detonate a blast on it.**

- **Chain reactions:** any warhead caught in a blast explodes too, and each one in the chain is worth more than the last. Let them bunch up, then pop the middle for a cluster bonus.
- **Shockwave:** a chain of 5 or more sends a shockwave to the other screen.
- **LINK pairs (gold):** finish one, then its twin on the other screen within 2.6 seconds for a giant **RESONANCE** blast.
- **MIRV:** splits into more warheads mid-fall. Blast it early.
- **DART:** a fast single letter. Hit it first.
- **Squads:** groups of three converge on purpose, so waiting can pay.
- **DRILL (orange):** a two- or three-letter pair picked from the transitions you find hardest, weighted by your error rate and your speed on each pair. Same-finger pairs and scissor pairs (top row to bottom row on neighbouring fingers) are treated as hard from the start. Finish one without a mistake for a CLEAN bonus. Each screen is one hand, so these are same-hand pairs. Alternation between hands is what SYNC rewards.
- **SYNC:** every keystroke that switches hands charges the purple bar at the bottom of each screen, and a mistake drains it. When it is full, press **Space** for a pulse that blasts every warhead on both screens for a flat bonus per kill. Pulse kills don't count towards your best chain or the Adaptive difficulty.
- **Cities:** four per screen, eight in total. Clearing a wave pays a bonus per surviving city (and extra for a flawless wave), and every second wave rebuilds one. Lose all eight and it's over.

Backspace or Esc drops your current locks. **Tab** mutes or unmutes the sound. **Space** fires a SYNC pulse when the bar is full. **Enter twice** (or END RUN in the top bar) ends the run early and shows your report. The game pauses when the window loses focus.

---

## 🔓 Progression

Waves introduce your keys gradually, so you build the layout from the home row outwards.

| Wave | Keys in play |
|------|--------------|
| 1 | Home row, without the inner index column |
| 2 | Full home row |
| 3 | Home and top rows |
| 4+ | Everything, including letters you placed on thumb or outer keys |

A short four-step tutorial runs the first time you play, and you can replay it from the menu. Pick **Chill**, **Normal**, **Hard** or **Adaptive** difficulty.

**Adaptive** tunes itself to you. It starts near Normal (and near where your last Adaptive run ended) and re-tunes the fall speed after every wave, between 0.6x and 1.5x:

- It speeds up when you stop warheads early in their fall and make few mistakes.
- It eases off when your accuracy drops or warheads reach the ground, and a lost city slows things down at once.

A SPEED readout in the top bar shows the current level with an arrow for the last change, and the run report plots it on the WPM chart.

---

## ⌨️ Pick Your Keyboard

Choose a board from the dropdown and the setup screen draws it from its real geometry: column stagger, rotated thumb clusters and add-ons such as touchpads, scroll pads and trackballs.

| Keyboard | Launch link | `kb` value |
|----------|-------------|------------|
| MoErgo Go60 | [?kb=go60](https://moosylog.github.io/cortex/?kb=go60) | `go60` |
| MoErgo Glove80 | [?kb=glove80](https://moosylog.github.io/cortex/?kb=glove80) | `glove80` |
| Corne (42-key) | [?kb=corne](https://moosylog.github.io/cortex/?kb=corne) | `corne` |
| Corne 3x5 / Sweep / Ferris (34-36 key) | [?kb=corne5](https://moosylog.github.io/cortex/?kb=corne5) | `corne5` (or `sweep`, `ferris`) |
| ZSA Voyager | [?kb=voyager](https://moosylog.github.io/cortex/?kb=voyager) | `voyager` |
| Keychron Orca Echo | [?kb=orca](https://moosylog.github.io/cortex/?kb=orca) | `orca` (or `orcaecho`, `echo`) |
| Standard ANSI 60% | [?kb=ansi60](https://moosylog.github.io/cortex/?kb=ansi60) | `ansi60` (or `ansi`) |
| Simple 3×10 grid | [?kb=grid](https://moosylog.github.io/cortex/?kb=grid) | `grid` |

### Startup switch

Add `?kb=<keyboard>` to the address and the game opens with that board already selected, so you can bookmark one link per keyboard. Case and punctuation don't matter: `?kb=Orca-Echo` is the same as `?kb=orca`. `?keyboard=` and `?hw=` work in place of `?kb=`. An unknown value is ignored.

Built-in layouts: **QWERTY, Colemak, Colemak-DH and Dvorak**.

---

## 🖱️ Drag-and-Drop Layout Editor

Your layout isn't limited to the presets. In the setup screen, rearrange it visually:

- **Drag a key onto another** to swap them, or **drag it onto an empty key** to move it. Tapping two keys works too.
- **Any key can hold a letter**, including outer columns and thumb keys. A letter plays for the half of the keyboard it sits on, and joins the game from wave 4.
- **Undo** steps back through your moves. Your custom layout is saved, and keys outside the main 3×5 blocks are remembered per keyboard.
- The keys are coloured by hand (cyan left, pink right) and, once you have played, by your accuracy on each key.
- START is blocked if a half has fewer than 4 letters.

---

## 📁 Import Your Keymap

Drop in a file instead of dragging, using **Load a keymap JSON** in the setup screen:

- **Keymap JSON (ZMK-style export):** layer 0 is read and the letter keys are mapped onto the board automatically. Supported: Go60, Glove80, Corne (36 and 42 key), Voyager, Orca Echo and Ferris/Sweep.
- **Board JSON:** load a board record (for example `go60.json`) to add a new board or update the geometry of an existing one. The keys need `hand`, `row` (`top`, `home`, `bottom`) and `col` (0-4 for the letter block).

Make sure layer 0 is your base letter layer. The dictionary and the letter pools adapt to whatever you load.

---

## 🔊 Sound

Everything is synthesised in the browser, so there are no audio files.

- **Keystroke sound:** off, **click** (a short filtered noise tick) or **beep** (a soft sine tone). Wrong keys get their own duller sound, and the pitch climbs a little with your combo.
- **Effects:** blasts, chains, wave starts, city losses and RESONANCE can be switched off separately from the keys.
- **Stereo by hand:** left-hand keys play in your left ear and right-hand keys in your right, and blasts pan to where they happen on screen. It makes a neglected hand easy to hear. Switch it off in the same menu box if you prefer.
- A built-in limiter keeps long chains from clipping. Press **Tab** in a run (or click SOUND in the HUD) to mute.

---

## 📈 Results, Stats and Progress

- Live HUD: score, wave, combo, alternation streak, WPM and cities left.
- **Run report:** score, WPM, raw WPM, accuracy (overall, left hand, right hand), consistency, best chain, best alternation streak, with a badge for a new best score or WPM.
- **WPM chart:** your last-10-seconds WPM and run average across the run, with markers for mistakes, lost cities and each new wave, so you can see where a run fell apart.
- **Key heatmap on your real keyboard:** error rate per key drawn on the actual board geometry, for **this run** or **all time**. All-time stats are stored per physical key and board, so switching layout or board doesn't mix them up.
- **Letter pairs to work on:** the report and the stats screen list your worst same-hand transitions with the error rate, average time between the two keys and whether it is a same-finger or scissor pair. They are stored per physical key pair and board, so changing layout doesn't mix them up.
- **Full stats screen:** averages, day streak, personal bests per difficulty, the last 12 runs and the all-time heatmap.
- WPM counts active play time only, not the gaps between waves or time spent paused.
- A local top 5 and your weakest keys, which the game spawns more often.
- Everything is stored in your browser. **Reset all saved data** at the bottom of the menu wipes it, and the stats screen can clear just the history.

---

## 🕹️ Quick Start

1. Open CORTEX, or a bookmarked `?kb=` link for your board.
2. Pick your layout, or drag keys into your own.
3. Choose a difficulty and hit **Enter**.
4. Defend the cities.

No installs. No accounts. One HTML file with zero dependencies.

---

## 🧬 Bottom Line

If you want to master a split keyboard and break your WPM plateau, standard typing tests won't cut it.

You need hand independence. You need spatial awareness. You need consequences.

**Two hands. Two skies. Eight cities.**
