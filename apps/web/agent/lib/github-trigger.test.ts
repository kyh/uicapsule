import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  buildCiFailureMessage,
  builderCiFailure,
  isOwnerMention,
  isReadyLabel,
  OWNER_ID,
} from "./github-trigger.ts";

const owner = { repository: "kyh/uicapsule", senderId: OWNER_ID };
const issue = (...names: string[]) => ({ labels: names.map((name) => ({ name })), number: 42 });

describe("isReadyLabel", () => {
  test("starts a build when the owner labels an issue ready", () => {
    assert.equal(
      isReadyLabel({ ...owner, action: "labeled", issue: issue("request", "ready") }),
      true,
    );
  });

  test("ignores the same label from anyone else", () => {
    assert.equal(
      isReadyLabel({ ...owner, action: "labeled", issue: issue("request", "ready"), senderId: 1 }),
      false,
    );
  });

  test("ignores other labels, a build already under way, other actions and other repositories", () => {
    assert.equal(isReadyLabel({ ...owner, action: "labeled", issue: issue("request") }), false);
    assert.equal(
      isReadyLabel({ ...owner, action: "labeled", issue: issue("ready", "building") }),
      false,
    );
    assert.equal(
      isReadyLabel({ ...owner, action: "opened", issue: issue("request", "ready") }),
      false,
    );
    assert.equal(
      isReadyLabel({
        ...owner,
        action: "labeled",
        issue: issue("request", "ready"),
        repository: "kyh/other",
      }),
      false,
    );
  });

  test("ignores an issue without labels", () => {
    assert.equal(isReadyLabel({ ...owner, action: "labeled", issue: {} }), false);
  });
});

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

const workflowRun = (actor: string, event = "pull_request") => ({
  actor: { login: actor },
  event,
  html_url: "https://github.com/kyh/uicapsule/actions/runs/7",
  id: 7,
  name: "CI",
});

describe("builderCiFailure", () => {
  const failed = {
    action: "completed",
    botName: "uicapsule",
    conclusion: "failure",
    pullRequests: [216],
    raw: workflowRun("uicapsule[bot]"),
    repository: "kyh/uicapsule",
  };

  test("fixes a failed pull request run the App pushed", () => {
    const failure = builderCiFailure(failed);

    assert.deepEqual(failure, {
      name: "CI",
      pullRequest: 216,
      runId: 7,
      url: "https://github.com/kyh/uicapsule/actions/runs/7",
    });
    assert.ok(failure !== null && buildCiFailureMessage(failure).includes("#216"));
  });

  test("leaves the owner's runs, other events, passing runs and other repositories alone", () => {
    assert.equal(builderCiFailure({ ...failed, raw: workflowRun("kyh") }), null);
    assert.equal(builderCiFailure({ ...failed, raw: workflowRun("uicapsule[bot]", "push") }), null);
    assert.equal(builderCiFailure({ ...failed, conclusion: "success" }), null);
    assert.equal(builderCiFailure({ ...failed, action: "requested" }), null);
    assert.equal(builderCiFailure({ ...failed, repository: "kyh/other" }), null);
  });

  test("needs a pull request, a known App and a run it can read", () => {
    assert.equal(builderCiFailure({ ...failed, pullRequests: [] }), null);
    assert.equal(builderCiFailure({ ...failed, botName: undefined }), null);
    assert.equal(builderCiFailure({ ...failed, raw: {} }), null);
  });
});
