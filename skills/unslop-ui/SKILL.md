---
name: unslop-ui
description: Find and fix the 30 habits that make an interface look AI-generated - decoration without meaning, wordy or hyped copy, too many competing buttons and badges, uneven alignment and spacing, layout shift, half-clickable rows, stacked dialogs, mismatched loading states. Use when building, reviewing, restyling or cleaning up any screen, or when the user says a UI looks generic, sloppy, templated, cluttered, misaligned or "AI-made", or asks to unslop it. For motion use the animation skills; this one is about what is on the screen.
---

# Unslop UI

Rules distilled from gokhan's three-part video series "How to unslop your UI" (x.com/gkurttech, December 2026). The wording, grouping, checks and exceptions here are our own.

One idea sits behind all 30: **everything on the screen has to earn its place.** Generated interfaces add things (a tint, a badge, a subtitle, a stat) because the space was free. Most fixes are deletions, and the rest make the things that stay agree with each other.

## How to run it

1. **Look before reading code.** Open every screen at the widths people really use, in light and dark. Include the states nobody screenshots: empty, loading, filtered to nothing, one item, very long names, a failed save, a form with an error.
2. **Measure, don't eyeball.** Read element positions from the page (`getBoundingClientRect`) and list left edges, right edges and the gaps between neighbours. Uneven spacing shows up as numbers that should match and don't.
3. **Go through the five groups below in order.** Deleting comes first, so you don't align something you are about to remove.
4. **Take a second pass that only deletes.** With the first fixes in, ask of each remaining element: would anyone miss it? Remove what no one would.
5. **Check again** in the same widths and states, and confirm nothing useful went missing. Removing text from the screen must not remove a control's accessible name.
6. **Report** what changed, by screen, and name anything you left alone on purpose.

**What the user chose wins.** If they asked for a color, a layout or a wording, or picked it from options, keep it and mention the conflict instead of overriding it. Never remove information or a feature just to look cleaner. If a fix would, propose it.

## 1. Decoration

| # | The tell | Do this | Leave it when |
| --- | --- | --- | --- |
| 1 | A colored stripe down the left of rows or cards | Drop it. Separate with space or a quiet fill | The color is a real key, like a calendar's own colors |
| 2 | Gradients, glows and colored shadows on cards, text or buttons | One flat color | It is a mask that hints at more to scroll |
| 3 | Emoji standing in for icons | One set of line icons, same size and stroke | The person typed the emoji |
| 4 | A sparkle icon on anything a model does | Name the action in words, no icon | Never |
| 5 | Pulsing "live" dots on things that aren't live | Show one only on what is happening right now | It reflects real state that updates |
| 6 | Different colors for icons, tags or subtitles just for variety | Neutral by default. Color means one thing: selected, urgent, wrong | The color itself is the data |
| 7 | Boxes inside boxes, and a border around every group | Group with space and a heading. At most one line between groups | A dense table needs its rules |
| 8 | Illustrated or generated stand-ins where a photo belongs | A real photo, or a plain empty space that offers to add one | Never invent a picture of a real thing |

## 2. Words

| # | The tell | Do this | Leave it when |
| --- | --- | --- | --- |
| 9 | A helper line under every title and field that repeats the label | Delete it | It answers something people really get wrong |
| 10 | Slogans as headings ("Room to breathe") | Name the thing: Storage, Backups, Files | It is a marketing headline, and even then be plain |
| 11 | Hype words: supercharge, elevate, seamless, effortless, cutting-edge | Say what it does and stop | Never |
| 12 | A small pill or tracked capitals above the heading | Delete it | Never |
| 13 | Buttons called Submit, OK or Confirm | Verb plus object: Send invite, Archive class | Cancel and Close already say what they do |
| 14 | Pilcrows, section signs, dashes and trailing dots used for style | Plain punctuation, or two sentences | A range like 34–36, or a minus sign |
| 15 | Stats nobody measured ("6,836+ happy customers") | Show real content, or nothing | The number comes from data you can point to |
| 16 | The same kind of value written several ways: dates, money, units | One format for each kind, everywhere | The original wording is a quote |

## 3. Hierarchy

| # | The tell | Do this | Leave it when |
| --- | --- | --- | --- |
| 17 | Several filled buttons competing in one view | One filled button for the main action. The rest quiet | - |
| 18 | A status badge on every row | Badge only the exceptions. Normal needs no label | People scan for that status all day |
| 19 | A new font size for every element | Three or four sizes. Use weight and color for the rest | Inputs on phones stay at 16px or more, or iOS zooms in |
| 20 | Greeting, stats, filters and metadata nobody asked for | Second pass: delete until the main content comes first | The filter is how people find things |
| 21 | One setting is a switch, the next a checkbox, the next a menu | One component for one kind of job | The choices really differ |
| 22 | Placement that ignores how good apps do it, like a total far from the pay button | Look at three real apps that do this job, then follow what they share | - |

## 4. Alignment

| # | The tell | Do this |
| --- | --- | --- |
| 23 | Left edges, field widths and buttons that are 1 to 8px apart | One left edge and one right edge per column. Zero difference, measured |
| 24 | Content that gets wider or narrower from page to page | The same width and side margins on every page and tab |
| 25 | Gaps that vary for no reason | Pick a short scale (4, 8, 12, 16, 24, 32). Same relationship, same gap |

Watch for the usual causes: an empty wrapper that still takes part in a flex or grid `gap`, a `min-height` kept for something hidden, paddings from two parents adding up, and optical extras such as a 2px inset on text under a picture.

## 5. Behavior

| # | The tell | Do this |
| --- | --- | --- |
| 26 | Only a small "View" link or the picture is clickable | The whole row or card opens it, with other controls inside still working on their own |
| 27 | Rows that give no sign they can be clicked | A quiet fill under the pointer, across the full row. Only for devices that hover |
| 28 | A dialog that opens another dialog | Do the step in place, inside the first one. For risky actions use undo or hold, not "Are you sure?" |
| 29 | Things that move when a picture, button or message arrives | Reserve the final size when it is sure to come. When it may never come, take no space at all |
| 30 | A spinner, then blocks, then bars, then content. Or "Nothing here" shown before loading ends | One placeholder in the shape of the real content, then the content. Show the empty state only after loading |

Also in the videos' spirit: a scrollbar should be thin, quiet and never push content sideways (`scrollbar-width: thin`, `scrollbar-gutter: stable`).

## Quick searches

Starting points, not proof. Check each hit on the screen.

| Looking for | Search for |
| --- | --- |
| Stripes | `border-left:`, `border-inline-start`, `border-l-` |
| Gradients and glows | `linear-gradient`, `radial-gradient`, `bg-gradient`, `background-clip: text`, `blur-3xl` |
| Too many sizes | every distinct `font-size`, then count them |
| Capitals | `text-transform: uppercase`, `letter-spacing: .1em`, `tracking-wide` |
| Characters as icons | `✓ ✕ × ★ → ✨ •` inside markup or strings |
| Vague buttons | `>Submit<`, `>OK<`, `>Confirm<`, `'Submit'` |
| Stacked dialogs | every place that opens a dialog, and what may already be open there |
| Missing hover | clickable elements with no `:hover` rule inside `@media (hover: hover)` |
| Mixed units | `yd` and `yards`, `min` and `minutes`, `toLocaleDateString` options that differ |

## Report format

- **Fixed:** screen, what was wrong in a few words, what it is now.
- **Left alone:** what, and why (the user chose it, or it carries meaning).
- **Not checked:** real devices, or states you could not reach.
