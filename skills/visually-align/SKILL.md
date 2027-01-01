---
name: visually-align
description: "Optically align UI with math instead of nudges: every offset comes from a formula in calc() (cap height, concentric padding and radii, pill corner compensation, centroid centering, hanging containers), then a script measures the painted pixels to prove it. Use when an icon, label, play button, badge, card or pill looks off-center or uneven, when text sits high or low beside an icon, when left edges don't line up, or when building a button, badge, input, card or icon primitive that should be aligned by default."
---

# Visually Align

Align what the eye sees, not the boxes, and get there with math. An offset someone tuned by eye is right for one font, one size and one icon. An offset derived from the geometry stays right when any of them changes.

Work in this order: **measure → find the cause → derive → fix the primitive → measure again**.

## Rules

1. **Derive every offset.** About to type `translate: 1px` or `padding-right: 14px`? Find the formula below that gives it. No formula fits? Measure the shape and store the result as a named token with a comment saying what was measured. Never ship a bare number.
2. **Fix the primitive, not the instance.** Formulas belong in the base styles of Button, Badge, Card, Row, Input and Icon, fed by the project's own spacing tokens. One screen needing a correction means the primitive is wrong.
3. **Use units that follow the type.** `1lh`, `1cap` and `em` hold when the font size, line height or icon size changes.
4. **Prove it on pixels.** Layout boxes lie about glyphs: a box can be centered to the hundredth of a pixel while its letters sit 1.5px low. Judging a screenshot by eye misses the same things.

## Measure

`measure.mjs` takes a screenshot with the target and one without it, and reads the difference, so it sees exactly what the target paints. Run it from a folder where Playwright is installed, against the running app.

```sh
# Do these share a left edge?
node <skill>/measure.mjs line http://localhost:3000 "h1::origin" ".card p::origin" ".badge::box"

# Is the label level with its icon?
node <skill>/measure.mjs line http://localhost:3000 ".btn svg" ".btn .label::cap" --edge middle

# Is the play icon's visual weight in the middle of its button?
node <skill>/measure.mjs center http://localhost:3000 ".play" ".play svg"

# How much clear space is on each side of the icon?
node <skill>/measure.mjs gaps http://localhost:3000 ".btn" ".btn svg"
```

Pick what to compare by what the eye reads:

| Target      | Measures                                      | Use it for                                            |
| ----------- | --------------------------------------------- | ----------------------------------------------------- |
| `x`         | the pixels it paints                          | icons, images, glyphs                                 |
| `x::cap`    | the band its capitals fill, whatever the word | vertical checks on text, so a "p" doesn't drag it low |
| `x::origin` | where its text starts                         | left edges of text at different sizes                 |
| `x::text`   | the pixels of its text alone                  | the clear space beside a label                        |
| `x::box`    | its border box                                | a badge, button or input with a visible fill          |

It repeats at 1280px and 375px wide and at a 16px and a 20px root, because an offset that only works at one size was a guess. More than 0.5px off prints `OFF` and exits 1. Change these with `--widths`, `--roots` and `--tolerance`. It measures at 4 device pixels per px to check the math; `--dpr 1` and `--dpr 2` show what a real screen rounds it to, which can add up to half a device pixel that no CSS removes.

No Playwright? Do the same by hand in whatever browser you have: screenshot the element with and without `visibility: hidden` at a high zoom and compare. Say that you did it this way.

## Formulas

### Text beside an icon: center the capitals

`align-items: center` centers the line box. Where the capitals sit inside that box is up to the font, so the same CSS is level in one font and 1.5px low in another. Trim the box to the capitals, then give the height back:

```css
.label {
  padding-block: calc((1lh - 1cap) / 2);
  text-box: trim-both cap alphabetic;
}
```

The label needs its own element: `text-box` does nothing to bare text inside a flex container, or to an inline `<span>` outside one in Chrome. Put it behind `@supports (text-box: trim-both cap alphabetic)`, padding included, or older browsers get the padding without the trim.

### Icon and text in a box: one clearance on every side

```css
.box {
  --py: 0.75em;
  --px: calc(var(--py) + (1lh - 1cap) / 2);
  display: flex;
  align-items: start;
  gap: var(--px);
  padding: var(--py) var(--px);
}

.box > .icon {
  --size: 20px; /* any size */
  flex: none;
  width: var(--size);
  height: var(--size);
  margin-block: calc((1lh - var(--size)) / 2);
  margin-inline: calc((1cap - var(--size)) / 2);
}
```

- `align-items: start` with the block margin centers the icon on the **first line**, so a second line doesn't drag it down.
- `--px` adds the half-leading the text already has above its capitals, so the space beside the text equals the space above it.
- The inline margin makes the icon's left, top and text-side clearances equal. Boxes stacked with a 12px dot, a 20px icon and a 28px avatar all center them on one vertical line.

### Buttons and pills: concentric icon, compensated label

```css
.button {
  --py: 0.5em;
  --px: 1em;
  --pill: calc(var(--py) + 0.5lh); /* the radius of a full pill */
  --r: min(var(--radius, 999px), var(--pill)); /* never the raw 999px */
  display: inline-flex;
  align-items: center;
  gap: max(var(--py), var(--px) - (1lh - 1cap) / 2);
  padding: var(--py) var(--px);
  border-radius: var(--r);
}

.button > :first-child { margin-inline-start: var(--edge); }
.button > :last-child { margin-inline-end: var(--edge); }

.button > .icon {
  --edge: calc(var(--py) - var(--px));
  width: 1lh;
  height: 1lh;
}

.button > .label {
  --edge: calc(var(--r) * (1 - pi / 4) * (var(--r) / var(--pill)));
}
```

- **Icon side:** the space to the rounded end becomes `--py`, the same as above and below, so the icon is concentric with the curve. This replaces "2px less padding on the icon side".
- **Label side:** two rounded corners remove `2r²(1 - π/4)` of area. Spread over the button's height, that is the space the eye loses, and `--edge` gives it back. At a radius of 0 it is 0.
- The `:first-child` and `:last-child` rules cover icon first, icon last, label only and icon only (a true circle) with no variants.
- A border adds to the height: include its width in `--pill`, or draw it with an inset `box-shadow`.
- Dividing a length by a length needs Chrome 140, Safari 26 or Firefox 158. Elsewhere the label's `--edge` is dropped and it gets plain `--px`. If the button is always a full pill, `calc(var(--pill) * 0.2146)` is the same value (`1 - π/4` worked out) and works wherever `lh` does.

### Lopsided shapes: put the centroid in the center

Centering a play triangle centers its box, which leaves its weight too far left. A triangle's centroid is a third of the way from its flat side, and the box's center is half way, so the shift is `1/2 - 1/3 = 1/6` of its width:

```css
.play svg { translate: calc(100% / 6); }

/* Corners rounded by --r, in rendered px, not viewBox units */
.play svg { translate: calc((100% - 2 * var(--r)) / 6); }
```

The percentage is of the `<svg>` box, so this only holds when the `viewBox` fits the triangle with no padding. Icon libraries pad theirs.

For those, and for any other solid lopsided shape (arrows, paper planes, carets), let the script find the centroid. `measure.mjs center` prints the shift as a percentage of the icon's own size, whether or not one is already applied. Put it in the icon's `viewBox` when you own the file, or in a token beside the icon:

```css
/* Centroid sits 6.2% left of the box center, measured with measure.mjs */
--play-optical-x: 6.2%;
```

A shape with an even outline, such as a round logo or a boxed icon, reads by that outline instead: center it with `gaps`, whatever the centroid says.

Don't mirror the shift in right-to-left layouts for playback icons, which never flip.

### Nested corners: subtract the gap

```css
--r-inner: max(0px, calc(var(--r-outer) - var(--gap)));
```

`--gap` is everything between the two edges: the padding plus the outer border.

### Left edges: pick one line, then decide what lands on it

The line is usually where the heading's text starts.

| Element                                                 | What lands on the line   | How                                                                     |
| ------------------------------------------------------- | ------------------------ | ----------------------------------------------------------------------- |
| Card, tray or hover row whose surface is a quiet accent | its content              | hang it: `margin-inline: calc(-1 * var(--px)); padding-inline: var(--px)` |
| Ghost button, link, lone icon                           | its label or glyph       | the same, so the hover area extends past the line                       |
| Filled badge, button, input                             | its visible edge         | nothing: the fill is the edge the eye reads                             |

No room to hang, at the viewport's edge say? Indent the heading by the same `--px` instead. Build hanging into the primitive as a `hang` prop or the ghost variant's default.

Compare text with `::origin`. A large letter also carries its own blank space on the left (about 2.5px on a 40px "H"), which `::text` shows. It differs for every letter, so leave it, except on display type with fixed words.

## Traps

- **`em`, `lh` and `cap` in a custom property resolve where it is used**, not where it is declared. `--px: 1em` on a button means something else on a child with a smaller font size. Set the font size on the parent, or register the property with `@property` and `syntax: "<length>"`.
- **`1lh` needs a line height that is set.** With `normal` it follows whichever font loaded.
- **The webfont must be loaded** before you measure. The script waits for it.
- **Don't fix a shared cause twice.** Trimming the label and then also nudging the icon puts it off again. Remove the old nudges first.

## Report

List each fix as: what was off and by how many px, the formula now in charge and where it lives, and the offset after. Name anything still over 0.5px and why.

---

The icon box, pill and play button formulas are by Haz ([@diegohaz](https://x.com/diegohaz)): [icon and text](https://x.com/diegohaz/status/2125355755851153836), [pills](https://x.com/diegohaz/status/2126399656791822658), [play icons](https://x.com/diegohaz/status/2135137175519785183).
