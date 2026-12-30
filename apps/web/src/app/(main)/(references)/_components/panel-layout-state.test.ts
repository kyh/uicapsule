import assert from "node:assert/strict";
import { test } from "node:test";

import { DEFAULT_LAYOUT, PANEL_BOUNDS, panelsSlide, reducePanels } from "./panel-layout-state.ts";

test("toggling a panel slides it and keeps its size", () => {
  const closed = reducePanels(DEFAULT_LAYOUT, { panel: "info", type: "toggle" });

  assert.deepEqual(closed.info, { open: false, size: PANEL_BOUNDS.info.initial });
  assert.equal(panelsSlide(DEFAULT_LAYOUT, closed), true);
  assert.deepEqual(reducePanels(closed, { panel: "info", type: "toggle" }), DEFAULT_LAYOUT);
});

test("a resize lands within the panel's bounds and never slides", () => {
  const wider = reducePanels(DEFAULT_LAYOUT, { panel: "props", size: 9000, type: "resize" });

  assert.deepEqual(wider.props, { open: true, size: PANEL_BOUNDS.props.max });
  assert.equal(panelsSlide(DEFAULT_LAYOUT, wider), false);
});

test("dragging a panel shut remembers the size the drag started from", () => {
  const closed = reducePanels(DEFAULT_LAYOUT, { panel: "info", size: 420, type: "close" });

  assert.deepEqual(closed.info, { open: false, size: 420 });
  assert.equal(panelsSlide(DEFAULT_LAYOUT, closed), true);
});

test("an action that changes nothing returns the same layout", () => {
  const { size } = DEFAULT_LAYOUT.info;

  assert.equal(
    reducePanels(DEFAULT_LAYOUT, { panel: "info", size, type: "resize" }),
    DEFAULT_LAYOUT,
  );
  assert.equal(reducePanels(DEFAULT_LAYOUT, { panel: "code", type: "close" }), DEFAULT_LAYOUT);
});
