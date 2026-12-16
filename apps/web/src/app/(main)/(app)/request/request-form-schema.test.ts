import assert from "node:assert/strict";
import { test } from "node:test";

import { requestFormSchema, splitLines } from "./request-form-schema.ts";

const blank = {
  author: { name: "", url: "" },
  credit: { name: "", url: "" },
  description: "",
  links: "",
  name: "",
  tags: "",
  website: "",
};

test("splitLines keeps the trimmed, non-blank lines", () => {
  assert.deepEqual(splitLines(" https://a.example \r\n\n https://b.example\n"), [
    "https://a.example",
    "https://b.example",
  ]);
});

test("accepts a blank form, since the server fills the blanks", () => {
  assert.ok(requestFormSchema.safeParse(blank).success);
});

test("wants one full URL per line", () => {
  assert.ok(!requestFormSchema.safeParse({ ...blank, links: "https://a.example\nb" }).success);
  assert.ok(requestFormSchema.safeParse({ ...blank, links: "https://a.example\n" }).success);
});

test("wants the author's link to be a full URL when given", () => {
  assert.ok(!requestFormSchema.safeParse({ ...blank, author: { name: "", url: "x.com" } }).success);
});
