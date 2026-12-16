import assert from "node:assert/strict";
import { test } from "node:test";

import { accountHandle, profileSections } from "./profile-menu-links.ts";

const labels = (sections: ReturnType<typeof profileSections>) =>
  sections.map((section) => section.map((link) => link.label));

test("signed out leads with Login and requests go to the public form", () => {
  const sections = profileSections(undefined, false);

  assert.deepEqual(labels(sections)[0], ["Login"]);
  assert.equal(sections[2]?.[1]?.href, "/request");
});

test("a signed-in account without a handle gets settings but no profile", () => {
  assert.deepEqual(labels(profileSections({ username: null }, true))[0], ["Settings"]);
});

test("an admin with a handle gets profile, settings and admin", () => {
  const sections = profileSections({ role: "admin", username: "kai" }, true);

  assert.deepEqual(labels(sections)[0], ["Your profile", "Settings", "Admin"]);
  assert.equal(sections[0]?.[0]?.href, "/u/kai");
  assert.equal(sections[2]?.[1]?.href, "/references/new");
});

test("the handle reads @username once claimed, else the name", () => {
  assert.equal(accountHandle({ name: "Kai", username: "kai" }), "@kai");
  assert.equal(accountHandle({ name: "Kai", username: "" }), "Kai");
});
