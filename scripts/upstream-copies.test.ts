import assert from "node:assert/strict";
import { test } from "node:test";

import { copyOf, filesStillNamed, repositoriesOf, unusedCopies } from "./upstream-copies.ts";

const first = "a".repeat(40);
const second = "b".repeat(40);

const lockAt = (commit: string) => ({
  lock: { knobs: { commit, sources: ["https://cdn.example/"] } },
  slug: "ada-ui",
});

const keyAt = (commit: string) => `${copyOf({ commit, registry: "knobs", slug: "ada-ui" })}a/b.js`;

test("only registries that are GitHub repositories are copied", () => {
  assert.deepEqual(
    repositoriesOf({
      github: "ada/ui.kit",
      namespace: "@ada",
      url: "https://ada.example/r/{name}.json",
    }),
    [["github", "ada/ui.kit"]],
  );
});

test("a copy goes once no lock uses its commit", () => {
  const stored = [keyAt(first), keyAt(second)];

  assert.deepEqual(unusedCopies(stored, [lockAt(first), lockAt(second)]), []);
  assert.deepEqual(unusedCopies(stored, [lockAt(second)]), [keyAt(first)]);
});

test("a file gone upstream counts only when the component names it", () => {
  const before = ["knob/knob.js", "dial/dial.js", "README.md"];

  assert.deepEqual(filesStillNamed(before, new Set(["dial/dial.js"]), `file: "knob/knob.js"`), [
    "knob/knob.js",
  ]);
});
