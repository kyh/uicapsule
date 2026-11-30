import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { isOwnerMention, OWNER_ID } from "./owner-mention";

const owner = { repository: "kyh/uicapsule", senderId: OWNER_ID };

describe("isOwnerMention", () => {
  test("continues a session when the owner names the bot", () => {
    assert.equal(
      isOwnerMention({
        ...owner,
        body: "@UICapsule-Builder re-record it",
        botName: "uicapsule-builder",
      }),
      true,
    );
  });

  test("ignores mentions from anyone else and comments that don't name the bot", () => {
    assert.equal(
      isOwnerMention({
        ...owner,
        body: "@uicapsule-builder go",
        botName: "uicapsule-builder",
        senderId: 1,
      }),
      false,
    );
    assert.equal(
      isOwnerMention({ ...owner, body: "looks good", botName: "uicapsule-builder" }),
      false,
    );
    assert.equal(isOwnerMention({ ...owner, body: "@ go", botName: undefined }), false);
  });
});
