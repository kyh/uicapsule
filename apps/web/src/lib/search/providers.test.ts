import assert from "node:assert/strict";
import { test } from "node:test";
import { analyze, embed, embeddingModel, judge, visionModel } from "./providers.ts";

test("OpenAI describes images and rewrites queries before embedding only text", async (t) => {
  const previous = process.env.AI_GATEWAY_API_KEY;
  process.env.AI_GATEWAY_API_KEY = "fixture-key";
  t.after(() => {
    if (previous === undefined) {
      delete process.env.AI_GATEWAY_API_KEY;
    } else {
      process.env.AI_GATEWAY_API_KEY = previous;
    }
  });
  const calls: string[] = [];
  const screenshot = "data:image/jpeg;base64,YQ==";
  const expected = { colors: ["#ee1122"], description: "Red volume dial", tags: ["sliders"] };

  const mock = t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    const requestBody = await new Response(init.body).text();
    const body = requestBody;
    calls.push(url);
    assert.equal(new Headers(init.headers).get("Authorization"), "Bearer fixture-key");

    if (url === "https://ai-gateway.vercel.sh/v1/responses") {
      assert.ok(body.includes(`"model":"openai/${visionModel}"`));
      assert.ok(body.includes('"store":false'));
      assert.ok(body.includes('"type":"json_schema"'));

      if (calls.length === 1) {
        assert.ok(body.includes(screenshot));
        assert.ok(body.includes('"effort":"low"'));
      } else {
        assert.ok(body.includes('"effort":"none"'));
      }

      return Response.json({
        output: [
          { type: "reasoning" },
          { content: [{ text: JSON.stringify(expected), type: "output_text" }], type: "message" },
        ],
      });
    }

    assert.equal(url, "https://ai-gateway.vercel.sh/v1/embeddings");
    assert.deepEqual(JSON.parse(body), {
      dimensions: 256,
      encoding_format: "float",
      input: [expected.description, "Knob"],
      model: `openai/${embeddingModel}`,
    });

    return Response.json({
      data: [1, 0].map((index) => ({
        embedding: Array.from({ length: 256 }, () => index),
        index,
      })),
    });
  });

  assert.deepEqual(await analyze("Turn a dial", screenshot, "index"), expected);
  assert.deepEqual(await analyze("like a stereo"), expected);
  const vectors = await embed([expected.description, "Knob"]);
  assert.deepEqual(
    vectors.map((row) => row[0]),
    [0, 1],
  );
  assert.equal(mock.mock.callCount(), 3);
});

test("Decisions batches scores by name and keeps reference and candidate images separate", async (t) => {
  const original = process.env;
  process.env = { ...original, AI_GATEWAY_API_KEY: "test-key", SEARCH_RERANK_IMAGES: "false" };
  t.after(() => {
    process.env = original;
  });
  const reference = "data:image/jpeg;base64,YQ==";
  const preview = "data:image/jpeg;base64,Yg==";

  const candidates = ["Dial", "Slider"].map((name) => ({
    colorMatch: 0.5,
    description: "Volume control",
    name,
    preview,
    tags: ["controls"],
    visualSimilarity: 0.8,
  }));

  const first = { name: "item0", score: 0, type: "score" };
  const second = { name: "item1", score: 3.75, type: "score" };
  let answers = [second, first];
  const requests: string[] = [];
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    const requestBody = await new Response(init.body).text();
    assert.equal(url, "https://ai-gateway.vercel.sh/v1/decisions");
    assert.equal(new Headers(init.headers).get("Authorization"), "Bearer test-key");
    requests.push(requestBody);

    return Response.json({ answers });
  });
  assert.deepEqual(await judge("volume", candidates, reference), [0, 3.75]);
  const text = requests[0] ?? assert.fail();
  assert.ok(!text.includes("data:image"));
  assert.equal(requests.length, 1);
  process.env.SEARCH_RERANK_IMAGES = "true";
  assert.deepEqual(await judge("volume", candidates, reference), [0, 3.75]);
  const request = requests[1] ?? assert.fail();
  assert.ok(request.includes('"model":"openai/gpt-6-luna-decisions"'));
  assert.ok(request.includes('"type":"score"'));
  assert.ok(request.includes(reference));
  assert.ok(request.includes(preview));
  assert.ok(request.indexOf(reference) < request.indexOf('"questions"'));
  assert.ok(request.indexOf(preview) > request.indexOf('"questions"'));

  const malformedAnswers = [
    [first],
    [first, first],
    [first, { ...second, score: 5 }],
    [first, { ...second, type: "refusal" }],
  ];

  const verify = async (index: number) => {
    answers = malformedAnswers[index] ?? assert.fail();
    assert.deepEqual(await judge("volume", candidates), []);
  };

  await verify(0);
  await verify(1);
  await verify(2);
  await verify(3);

  delete process.env.AI_GATEWAY_API_KEY;
  delete process.env.VERCEL_OIDC_TOKEN;
  assert.deepEqual(await judge("volume", candidates), []);
  assert.equal(requests.length, 6);
});

test("deployment OIDC is resolved for each Gateway call", async (t) => {
  const original = process.env;
  process.env = { ...original, AI_GATEWAY_API_KEY: "", VERCEL_OIDC_TOKEN: "first" };
  t.after(() => {
    process.env = original;
  });
  const headers: string[] = [];
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    await new Response(init.body).text();
    assert.equal(url, "https://ai-gateway.vercel.sh/v1/embeddings");
    headers.push(new Headers(init.headers).get("Authorization") ?? "");

    return Response.json({ data: [{ embedding: Array.from({ length: 256 }, () => 0), index: 0 }] });
  });
  await embed(["dial"]);
  process.env.VERCEL_OIDC_TOKEN = "second";
  await embed(["slider"]);
  delete process.env.VERCEL_OIDC_TOKEN;
  assert.deepEqual(await embed(["offline"]), []);
  assert.deepEqual(headers, ["Bearer first", "Bearer second"]);
});
