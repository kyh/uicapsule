---
name: uicapsule
description: Find and install UICapsule components — interactive React components with unusual motion (hardware gestures, OS animations, physical mechanisms). Use when someone wants a component that moves in a memorable way, asks for a specific UICapsule component, or wants a starting point for a playful control, effect or layout in a React project.
---

# UICapsule

UICapsule is a curated gallery of interactive React components with unusual motion. It is not a general UI kit: reach for it when the motion is the point.

## Find a component

Call `search_components` with free text describing what the component does or looks like, such as `"rotary dial"` or `"ios volume slider"`. Leave `query` out to list the newest components. Narrow with `tags`: kind tags (`effects`, `controls`, `cards-grids`, `navigation`, `data`, `pages`, `design-systems`) and style tags (`minimal`, `geometric`, `skeuomorphism`, `pixel-art`, `colorful`, `cyberpunk`, `silly`).

Each result has a `url`. Share it so the person can watch the component move before choosing. Where the host renders MCP Apps, the results also appear as a gallery the person can browse and pick from.

## Install it

Call `get_component` with the chosen result's `slug`. It returns the install command, npm dependencies and the full source of every file.

- Prefer the shadcn command it returns: it writes the files into the project for you.
- Without a `components.json`, write the returned files at the same paths and install the listed dependencies.
- Components need React 19 and Tailwind CSS v4. If one renders unstyled, add an `@source` line for its folder to the stylesheet that imports Tailwind.

## Adapt it

Change props, content and colours to fit the project. Keep the timing, springs and gestures: the motion is what was curated.
