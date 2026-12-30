---
name: unslop-ui
description: Find and fix the 50 habits that make an interface look AI-generated - decoration without meaning, beige pages and default fonts, wordy or hyped copy, vague errors, too many competing buttons and badges, uneven alignment, spacing and corners, screens that don't match each other, layout shift, needless toasts and fade-ins, half-clickable rows, stacked dialogs, mismatched loading states. Use when building, reviewing, restyling or cleaning up any screen, or when the user says a UI looks generic, sloppy, templated, cluttered, misaligned, inconsistent or "AI-made", or asks to unslop it. For motion use the animation skills; this one is about what is on the screen.
---

# Unslop UI

50 things that make an interface look AI-generated, and how to fix them. Based on gokhan's video series "How to unslop your UI" (x.com/gkurttech).

If something on the screen isn't useful, remove it. Keep the rest consistent, and make it fit the product.

## How to run it

1. **Look before reading code.** Open every screen at the widths people really use, in light and dark. Include the states nobody screenshots: empty, loading, filtered to nothing, one item, very long names, a failed save, a form with an error. Then put the main screens side by side: some faults only show between screens.
2. **Measure, don't eyeball.** Read element positions from the page (`getBoundingClientRect`) and list left edges, right edges and the gaps between neighbours. List corner radii too. Uneven spacing shows up as numbers that should match and don't.
3. **Go through the five groups below in order.** Deleting comes first, so you don't align something you are about to remove.
4. **Take a second pass that only deletes.** With the first fixes in, ask of each remaining element: would anyone miss it? Remove what no one would.
5. **Check again** in the same widths and states, and confirm nothing useful went missing. Removing text from the screen must not remove a control's accessible name.
6. **Report** what changed, by screen, and name anything you left alone on purpose.

**What the user chose wins.** If they asked for a color, a font, a layout or a wording, or picked it from options, keep it and mention the conflict instead of overriding it. Never remove information or a feature just to look cleaner. If a fix would, propose it.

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
| 9 | An arrow after the words on a button | Just the words | A chevron on a row that opens something, or ↗ on a link that leaves the app |
| 10 | Grid lines or dots behind a page or a hero | A plain background | The grid is a tool, as on a drawing canvas or a chart |
| 11 | 01, 02, 03 beside things that have no order | Drop the numbers | They are real steps, done in that order |
| 12 | A cream page, serif headings and a terracotta button, whatever the product is | Take the colors and type from the subject itself | It is the brand's own look |
| 13 | The font and icons every generator starts with, unchanged (often Inter and Lucide) | A typeface that suits the subject, and icons as heavy as its strokes | The app should feel native to its platform, so it uses the system font |

## 2. Words

| # | The tell | Do this | Leave it when |
| --- | --- | --- | --- |
| 14 | A helper line under every title and field that repeats the label | Delete it | It answers something people really get wrong |
| 15 | Slogans as headings ("Room to breathe") | Name the thing: Storage, Backups, Files | It is a marketing headline, and even then be plain |
| 16 | Hype words: supercharge, elevate, seamless, effortless, cutting-edge | Say what it does and stop | Never |
| 17 | A small pill or tracked capitals above the heading | Delete it | Never |
| 18 | Buttons called Submit, OK or Confirm | Verb plus object: Send invite, Archive class | Cancel and Close already say what they do |
| 19 | Pilcrows, section signs, dashes and trailing dots used for style | Plain punctuation, or two sentences | A range like 34–36, or a minus sign |
| 20 | Stats nobody measured ("6,836+ happy customers") | Show real content, or nothing | The number comes from data you can point to |
| 21 | The same kind of value written several ways: dates, money, units | One format for each kind, everywhere | The original wording is a quote |
| 22 | "Oops! Something went wrong" | Say what happened, mark the thing at fault, and make the button the way out: "This photo is over 10 MB", Choose another photo | The cause is unknown. Then say what is safe: "Not saved. Your text is still here" |
| 23 | The system's words on screen: device IDs, error codes, "Initiate sync" | The words people use themselves: "Hallway lamp", "Update now" | The readers are experts and the term is theirs |
| 24 | "Good morning, Sam!" and a line about what is happening today | Start with the content, under a heading that says what is there: "3 orders to pack" | Never |

## 3. Hierarchy

| # | The tell | Do this | Leave it when |
| --- | --- | --- | --- |
| 25 | Several filled buttons competing in one view | One filled button for the main action. The rest quiet | - |
| 26 | A status badge on every row | Badge only the exceptions. Normal needs no label | People scan for that status all day |
| 27 | A new font size for every element | Three or four sizes. Use weight and color for the rest | Inputs on phones stay at 16px or more, or iOS zooms in |
| 28 | Stats, filters and metadata nobody asked for | Second pass: delete until the main content comes first | The filter is how people find things |
| 29 | One setting is a switch, the next a checkbox, the next a menu | One component for one kind of job | The choices really differ |
| 30 | Placement that ignores how good apps do it, like a total far from the pay button | Look at three real apps that do this job, then follow what they share | - |
| 31 | A page of evenly sized text, with nothing to look at first | One strong anchor made from real content: a photo, a map, a chart, the number people came for | Lists, settings and forms, where people scan for one row |
| 32 | A "Quick actions" box far from the things it changes | Put each control on the row it changes | It acts on the whole page, or on several chosen items |
| 33 | A long list of famous brands by name, each with its own Connect button | A grid of their official logos, where each logo is the button. Keep the name for screen readers and on hover | The logo isn't widely known. Then show the name too |

## 4. Alignment

| # | The tell | Do this | Leave it when |
| --- | --- | --- | --- |
| 34 | Left edges, field widths and buttons that are 1 to 8px apart | One left edge and one right edge per column. Zero difference, measured | - |
| 35 | Content that gets wider or narrower from page to page | The same width and side margins on every page and tab | - |
| 36 | Gaps that vary for no reason | Pick a short scale (4, 8, 12, 16, 24, 32). Same relationship, same gap | - |
| 37 | Screens that look like different apps: one title centered and the next not, other button shapes, other row heights | Same title size and place, same rows, same button shape and place, same use of capitals | - |
| 38 | Numbers in a column that start at the left, so the decimal points wander | Align right, same number of decimals, `font-variant-numeric: tabular-nums` | The number is a name, like a phone or order number |
| 39 | A rounded card holding pictures and buttons with unrelated corners | Inner radius = outer radius minus the gap between them, the same for everything at that level | The gap is wider than the outer radius. Then use one small radius |
| 40 | Facts strung on one line with dots, bars or slashes | Give each fact its own column or line. Put the one people compare, like the price, at the right edge | Breadcrumbs, dates and fractions |
| 41 | Text wrapped into a narrow strip because a wide control sits beside it | Give the text the width. Use a smaller control, such as a menu, or move it below | - |
| 42 | The same gap everywhere, so a label is as close to the field above as to its own | Three distances: small inside a pair, medium between items, large between groups, such as 8, 16 and 32 | - |

Watch for the usual causes: an empty wrapper that still takes part in a flex or grid `gap`, a `min-height` kept for something hidden, paddings from two parents adding up, and optical extras such as a 2px inset on text under a picture.

## 5. Behavior

| # | The tell | Do this | Leave it when |
| --- | --- | --- | --- |
| 43 | Only a small "View" link or the picture is clickable | The whole row or card opens it, with other controls inside still working on their own | - |
| 44 | Rows that give no sign they can be clicked | A quiet fill under the pointer, across the full row. Only for devices that hover | - |
| 45 | A dialog that opens another dialog | Do the step in place, inside the first one. For risky actions use undo or hold, not "Are you sure?" | - |
| 46 | Things that move when a picture, button or message arrives | Reserve the final size when it is sure to come. When it may never come, take no space at all | - |
| 47 | A spinner, then blocks, then bars, then content. Or "Nothing here" shown before loading ends | One placeholder in the shape of the real content, then the content. Show the empty state only after loading | - |
| 48 | A "Success!" message for something people just saw happen | Nothing. The switch that moved is the message | The result is out of sight, can be undone, or failed |
| 49 | Every section fading or sliding in on scroll | Show it at once | The motion answers something the person did |
| 50 | Filters, search and tabs that are lost on reload and can't be shared | Keep them in the address, read them back on load, and make Back work | There is no address, as in a native app: remember the last view instead. Never put private text in an address |

Also in the videos' spirit: a scrollbar should be thin, quiet and never push content sideways (`scrollbar-width: thin`, `scrollbar-gutter: stable`).

## Quick searches

Starting points, not proof. Check each hit on the screen.

| Looking for | Search for |
| --- | --- |
| Stripes | `border-left:`, `border-inline-start`, `border-l-` |
| Gradients and glows | `linear-gradient`, `radial-gradient`, `bg-gradient`, `background-clip: text`, `blur-3xl` |
| Grid backgrounds | `background-size` next to a gradient with `1px, transparent 1px` |
| Beige and default looks | `#F4F1EA`, `#FAF7F2`, `#D97757`, a serif on headings only, `Inter`, `lucide` |
| Too many sizes | every distinct `font-size`, then count them |
| Unrelated corners | every distinct `border-radius`, `rounded-`, then compare parent and child |
| Capitals | `text-transform: uppercase`, `letter-spacing: .1em`, `tracking-wide` |
| Characters as icons | `✓ ✕ × ★ → ✨ •` inside markup or strings |
| Separators | `·`, `•` or a spaced `\|` or `/` in strings, `.join(' · ')` |
| False steps | `01`, `02`, `padStart(2` near an index |
| Vague buttons | `>Submit<`, `>OK<`, `>Confirm<`, `'Submit'` |
| Vague errors | `Something went wrong`, `Oops`, `try again later` |
| Greetings | `Good morning`, `Welcome back` |
| Needless messages | `toast.success(`, `Success!`, `successfully` |
| Fade-ins | `whileInView`, `IntersectionObserver`, `data-aos`, `fade-in-up` |
| Loose numbers | amounts in tables without `tabular-nums` and right alignment |
| Stacked dialogs | every place that opens a dialog, and what may already be open there |
| Missing hover | clickable elements with no `:hover` rule inside `@media (hover: hover)` |
| Lost filters | filter state that never reaches `URLSearchParams`, `history.replaceState` or the router |
| Mixed units | `yd` and `yards`, `min` and `minutes`, `toLocaleDateString` options that differ |

## Report format

- **Fixed:** screen, what was wrong in a few words, what it is now.
- **Left alone:** what, and why (the user chose it, or it carries meaning).
- **Not checked:** real devices, or states you could not reach.
