import assert from "node:assert/strict";
import { test } from "node:test";

import { backupFolder, shadcnAddress, upstreamItem } from "./upstream.ts";

const registries = {
  github: "ada/ui",
  namespace: "@ada",
  url: "https://ada.example/r/{name}.json",
};

const addressOf = (path: string) => {
  const item = upstreamItem(registries, path);

  return item && shadcnAddress(item);
};

test("an item forwards to its address in each kind of registry", () => {
  assert.equal(addressOf("github/knob"), "ada/ui/knob");
  assert.equal(addressOf("namespace/knob"), "@ada/knob");
  assert.equal(addressOf("url/knob"), "https://ada.example/r/knob.json");
  assert.equal(addressOf("github/dials/knob"), "ada/ui/dials/knob");
});

test("a path outside the component's registries forwards nowhere", () => {
  assert.equal(addressOf("other/knob"), null);
  assert.equal(addressOf("constructor/knob"), null);
  assert.equal(addressOf("github"), null);
  assert.equal(addressOf("github/../../eve/ui/knob"), null);
  assert.equal(addressOf("url/knob?x=1"), null);
});

test("only a GitHub registry has a backup of ours", () => {
  assert.equal(backupFolder(registries.github), "upstream/ada/ui");
  assert.equal(backupFolder(registries.namespace), null);
  assert.equal(backupFolder(registries.url), null);
});
