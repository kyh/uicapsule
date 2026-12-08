import assert from "node:assert/strict";
import { test } from "node:test";

import { elementName, pageName } from "./name.ts";

const site = "linear.app";

test("an element is named by what it says and what it is", () => {
  assert.equal(elementName({ kind: "button", site, text: "sign up" }), "Sign up button");
  assert.equal(elementName({ kind: "", site, text: "Pricing" }), "Pricing");
});

test("the kind is not repeated", () => {
  assert.equal(elementName({ kind: "menu", site, text: "Command menu" }), "Command menu");
});

test("an element that says nothing is named by its site", () => {
  assert.equal(elementName({ kind: "slider", site, text: "" }), "Slider on linear.app");
  assert.equal(elementName({ kind: "", site, text: "" }), "Element on linear.app");
});

test("a page is named by its title, or its site without one", () => {
  assert.equal(pageName({ site, title: "Linear" }), "Linear");
  assert.equal(pageName({ site, title: "" }), "Linear.app");
});

test("a long name is cut between words", () => {
  const name = pageName({ site, title: "word ".repeat(30).trim() });

  assert.ok(name.length <= 60);
  assert.match(name, /word…$/u);
});
