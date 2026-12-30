import assert from "node:assert/strict";
import { test } from "node:test";
import { embeddingModel } from "@repo/service/search/embed";
import { createGateway, visionModel } from "./providers.ts";

interface Call {
  authorization: string | null;
  body: string;
  url: string;
}

const recorder = (reply: (call: Call) => Response) => {
  const calls: Call[] = [];

  const fetch = async (input: string | URL | Request, init?: RequestInit) => {
    const call = {
      authorization: new Headers(init?.headers).get("Authorization"),
      body: await new Response(init?.body).text(),
      url: input instanceof Request ? input.url : input.toString(),
    };

    calls.push(call);

    return reply(call);
  };

  return { calls, fetch };
};

test("OpenAI describes images and rewrites queries before embedding only text", async () => {
  const screenshot = "data:image/jpeg;base64,YQ==";
  const expected = { colors: ["#ee1122"], description: "Red volume dial", tags: ["sliders"] };

  const { calls, fetch } = recorder(({ url }) =>
    url === "https://ai-gateway.vercel.sh/v1/responses"
      ? Response.json({
          output: [
            { type: "reasoning" },
            { content: [{ text: JSON.stringify(expected), type: "output_text" }], type: "message" },
          ],
        })
      : Response.json({
          data: [1, 0].map((index) => ({
            embedding: Array.from({ length: 256 }, () => index),
            index,
          })),
        }),
  );

  const gateway = createGateway({ fetch, rerankImages: false, token: () => "fixture-key" });

  assert.deepEqual(await gateway.analyze("Turn a dial", screenshot, "index"), expected);
  assert.deepEqual(await gateway.analyze("like a stereo"), expected);

  const vectors = await gateway.embed([expected.description, "Knob"]);

  assert.deepEqual(
    vectors.map((row) => row[0]),
    [0, 1],
  );

  const [indexing, querying, embedding] = calls;

  if (indexing === undefined || querying === undefined || embedding === undefined) {
    assert.fail("expected three Gateway calls");
  }

  assert.equal(calls.length, 3);
  assert.ok(calls.every((call) => call.authorization === "Bearer fixture-key"));

  for (const call of [indexing, querying]) {
    assert.equal(call.url, "https://ai-gateway.vercel.sh/v1/responses");
    assert.ok(call.body.includes(`"model":"openai/${visionModel}"`));
    assert.ok(call.body.includes('"store":false'));
    assert.ok(call.body.includes('"type":"json_schema"'));
  }

  assert.ok(indexing.body.includes(screenshot));
  assert.ok(indexing.body.includes('"effort":"low"'));
  assert.ok(querying.body.includes('"effort":"none"'));
  assert.equal(embedding.url, "https://ai-gateway.vercel.sh/v1/embeddings");
  assert.deepEqual(JSON.parse(embedding.body), {
    dimensions: 256,
    encoding_format: "float",
    input: [expected.description, "Knob"],
    model: `openai/${embeddingModel}`,
  });
});

const candidates = ["Dial", "Slider"].map((name) => ({
  colorMatch: 0.5,
  description: "Volume control",
  name,
  preview: "data:image/jpeg;base64,Yg==",
  tags: ["controls"],
  visualSimilarity: 0.8,
}));

const reference = "data:image/jpeg;base64,YQ==";
const first = { name: "item0", score: 0, type: "score" };
const second = { name: "item1", score: 3.75, type: "score" };

test("Decisions batches scores by name and keeps images out unless reranking with them", async () => {
  const { calls, fetch } = recorder(() => Response.json({ answers: [second, first] }));
  const gateway = createGateway({ fetch, rerankImages: false, token: () => "test-key" });

  assert.deepEqual(await gateway.judge("volume", candidates, reference), [0, 3.75]);
  assert.equal(calls.length, 1);
  assert.equal(calls[0]?.url, "https://ai-gateway.vercel.sh/v1/decisions");
  assert.equal(calls[0].authorization, "Bearer test-key");
  assert.ok(!calls[0].body.includes("data:image"));
});

test("Decisions with images keeps the reference and each candidate's preview apart", async () => {
  const { calls, fetch } = recorder(() => Response.json({ answers: [second, first] }));
  const gateway = createGateway({ fetch, rerankImages: true, token: () => "test-key" });

  assert.deepEqual(await gateway.judge("volume", candidates, reference), [0, 3.75]);

  const request = calls[0]?.body ?? assert.fail();
  const preview = candidates[0]?.preview ?? assert.fail();

  assert.ok(request.includes('"model":"openai/gpt-6-luna-decisions"'));
  assert.ok(request.includes('"type":"score"'));
  assert.ok(request.indexOf(reference) < request.indexOf('"questions"'));
  assert.ok(request.indexOf(preview) > request.indexOf('"questions"'));
});

test("Decisions answers nothing for a malformed reply, and nothing is sent without a token", async () => {
  const [missing, duplicate, outOfRange, refusal] = [
    [first],
    [first, first],
    [first, { ...second, score: 5 }],
    [first, { ...second, type: "refusal" }],
  ];

  let answers = missing;
  const { calls, fetch } = recorder(() => Response.json({ answers }));
  let token = "test-key";
  const gateway = createGateway({ fetch, rerankImages: false, token: () => token });

  const verify = async (reply: typeof answers) => {
    answers = reply;
    assert.deepEqual(await gateway.judge("volume", candidates), []);
  };

  await verify(missing);
  await verify(duplicate);
  await verify(outOfRange);
  await verify(refusal);

  token = "";
  assert.equal(gateway.enabled(), false);
  assert.deepEqual(await gateway.judge("volume", candidates), []);
  assert.equal(calls.length, 4);
});

test("the token is read for each Gateway call", async () => {
  const { calls, fetch } = recorder(() =>
    Response.json({ data: [{ embedding: Array.from({ length: 256 }, () => 0), index: 0 }] }),
  );

  const tokens = ["first", "second", ""];
  const gateway = createGateway({ fetch, rerankImages: false, token: () => tokens[0] ?? "" });

  await gateway.embed(["dial"]);
  tokens.shift();
  await gateway.embed(["slider"]);
  tokens.shift();
  assert.deepEqual(await gateway.embed(["offline"]), []);
  assert.deepEqual(
    calls.map((call) => call.authorization),
    ["Bearer first", "Bearer second"],
  );
});
