import assert from "node:assert/strict";
import { test } from "node:test";

import type { CreateReferenceRequest, PrepareReferenceInput } from "./reference-schema.ts";
import { saveReference } from "./save-reference.ts";

const ID = "0123456789abcdef";

const fakeApi = () => {
  const calls = {
    created: new Array<CreateReferenceRequest>(),
    prepared: new Array<PrepareReferenceInput>(),
    puts: new Array<string>(),
  };

  const client = {
    reference: {
      create: async (input: CreateReferenceRequest) => {
        calls.created.push(input);

        return await Promise.resolve({
          issueUrl: "https://github.com/x/1",
          savedTo: "github" as const,
        });
      },
      prepare: async (input: PrepareReferenceInput) => {
        calls.prepared.push(input);

        return await Promise.resolve({
          id: ID,
          uploads: input.files.map(({ name }) => ({
            contentType: "image/png",
            name,
            url: `https://uploads.example/${name}`,
          })),
        });
      },
    },
  };

  return { calls, client };
};

const fields = { description: "", name: "Dial", links: [] };

test("a save asks for upload URLs, uploads every file to its URL, then saves under the id", async () => {
  const { calls, client } = fakeApi();

  const files = [
    new File(["a"], "capture.png", { type: "image/png" }),
    new File(["bb"], "video-1.webm"),
  ];

  const result = await saveReference(
    { ...fields, files },
    {
      client,
      fetch: async (url, init) => {
        calls.puts.push(
          `${init.method ?? ""} ${url} ${new Headers(init.headers).get("content-type") ?? ""}`,
        );

        return await Promise.resolve(new Response(null, { status: 200 }));
      },
    },
  );

  assert.deepEqual(calls.prepared, [
    {
      files: [
        { name: "capture.png", size: 1 },
        { name: "video-1.webm", size: 2 },
      ],
    },
  ]);
  assert.deepEqual(calls.puts.toSorted(), [
    "PUT https://uploads.example/capture.png image/png",
    "PUT https://uploads.example/video-1.webm image/png",
  ]);
  assert.deepEqual(calls.created, [{ ...fields, files: ["capture.png", "video-1.webm"], id: ID }]);
  assert.deepEqual(result, {
    id: ID,
    saved: { issueUrl: "https://github.com/x/1", savedTo: "github" },
  });
});

test("a save with no files uploads nothing", async () => {
  const { calls, client } = fakeApi();

  await saveReference(
    { ...fields, files: [] },
    {
      client,
      fetch: async () => await Promise.reject(new Error("no upload expected")),
    },
  );

  assert.deepEqual(calls.created, [{ ...fields, files: [], id: ID }]);
});

test("a refused upload stops the save with the upload route's message, or a generic one", async () => {
  const file = new File(["a"], "capture.png");

  const refused = async (response: Response, message: string) => {
    const { calls, client } = fakeApi();

    await assert.rejects(
      saveReference(
        { ...fields, files: [file] },
        { client, fetch: async () => await Promise.resolve(response) },
      ),
      { message },
    );
    assert.equal(calls.created.length, 0);
  };

  await refused(Response.json({ error: "Too large" }, { status: 413 }), "Too large");
  await refused(new Response("nope", { status: 500 }), "Couldn't upload capture.png. Try again.");
});
