import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { test } from "node:test";
import type { TestContext } from "node:test";
import { getDb } from "@repo/db/drizzle-client";
import { user } from "@repo/db/drizzle-schema-auth";
import { skillToken } from "@repo/db/drizzle-schema-skill";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { resetDatabaseBeforeEach } from "../test-support/db-suite.test-utils.ts";
import { readAnimationsDev } from "./animations-dev.ts";
import { readInterfaceCraft } from "./interface-craft.ts";
import { connectSkills, disconnectSkills, memberSkills } from "./skill-service.ts";
import type { SkillReaders } from "./skill-service.ts";
import type { SkillReader } from "./skill-reader.ts";
import { connectedSkills } from "./skill-store.ts";

resetDatabaseBeforeEach();

const ADA = { id: "ada" };
const BOB = { id: "bob" };
const TOKEN = "member-token";
const SOURCE = "interface-craft";

const base64 = (text: string) => Buffer.from(text).toString("base64");

const SKILLS = {
  skills: [
    {
      files: [
        { content: base64("---\nname: craft\ndescription: Craft.\n---\n"), path: "SKILL.md" },
        { content: Buffer.from([0xff, 0xfe, 0x00]).toString("base64"), path: "cover.png" },
      ],
      name: "craft",
    },
  ],
};

interface Maker {
  answer: { body: unknown; location?: string; status: number };
  readers: SkillReaders;
  seen: (string | undefined)[];
}

const keepingNothing = (ask: SkillReader["ask"]) => ({ ask, read: ask });

const openMaker = async (context: TestContext) => {
  const maker: Pick<Maker, "answer" | "seen"> = { answer: { body: SKILLS, status: 200 }, seen: [] };

  const server = createServer((request, response) => {
    maker.seen.push(request.headers.authorization);

    const known = request.headers.authorization === `Bearer ${TOKEN}`;
    const { body, location, status } = known ? maker.answer : { body: {}, status: 401 };

    response.writeHead(status, location === undefined ? {} : { location });
    response.end(JSON.stringify(body));
  });

  server.listen(0, "127.0.0.1");
  await once(server, "listening");

  context.after(() => {
    server.close();
  });

  const { port } = z.object({ port: z.number() }).parse(server.address());
  const url = `http://127.0.0.1:${port}/members`;

  return Object.assign(maker, {
    readers: {
      "animations-dev": keepingNothing(async (token) => await readAnimationsDev(token, url)),
      [SOURCE]: keepingNothing(async (token) => await readInterfaceCraft(token, url)),
    },
  }) satisfies Maker;
};

const addUsers = async () => {
  await getDb()
    .insert(user)
    .values([ADA, BOB].map(({ id }) => ({ email: `${id}@example.com`, id, name: id })));
};

test("a member's token opens the skills for that account and no other", async (context) => {
  await addUsers();
  const { readers, seen } = await openMaker(context);

  assert.deepEqual(await connectSkills(ADA, { source: SOURCE, token: TOKEN }, readers), {
    skills: ["craft"],
    source: SOURCE,
  });

  const [skill, ...rest] = await memberSkills(ADA, readers);

  assert.equal(rest.length, 0);
  assert.equal(skill?.name, "craft");
  assert.deepEqual(
    skill.files.map((file) => file.path),
    ["SKILL.md"],
  );

  const asked = seen.length;

  assert.deepEqual(await memberSkills(BOB, readers), []);
  assert.equal(seen.length, asked);
});

test("animations.dev's plain and base64 files are both read, and each maker keeps its own token", async (context) => {
  await addUsers();
  const maker = await openMaker(context);
  await connectSkills(ADA, { source: SOURCE, token: TOKEN }, maker.readers);

  maker.answer.body = {
    skills: [
      {
        files: [
          { content: "# Animate", name: "SKILL.md" },
          { content: base64("run()"), encoding: "base64", name: "scripts/run.js" },
          { content: "iVBORw0KGgo=", encoding: "base64", name: "cover.png" },
        ],
        name: "animate",
      },
    ],
    unavailable: [],
  };

  await connectSkills(ADA, { source: "animations-dev", token: TOKEN }, maker.readers);

  assert.deepEqual(await memberSkills(ADA, maker.readers), [
    {
      files: [
        { path: "SKILL.md", text: "# Animate" },
        { path: "scripts/run.js", text: "run()" },
      ],
      name: "animate",
    },
  ]);

  const connected = await connectedSkills(ADA.id);
  assert.deepEqual(connected.map((entry) => entry.source).toSorted(), ["animations-dev", SOURCE]);
});

test("the token is stored sealed, and never listed", async (context) => {
  await addUsers();
  const { readers } = await openMaker(context);
  await connectSkills(ADA, { source: SOURCE, token: TOKEN }, readers);

  const [row] = await getDb().select().from(skillToken);

  assert.doesNotMatch(JSON.stringify(row), new RegExp(TOKEN, "u"));

  const [listed] = await connectedSkills(ADA.id);

  assert.deepEqual(Object.keys(listed ?? {}).toSorted(), ["connectedAt", "source"]);

  await getDb().update(skillToken).set({ userId: BOB.id });
  assert.deepEqual(await memberSkills(BOB, readers), []);
});

test("a token its maker refuses is not kept, and keeps the earlier one", async (context) => {
  await addUsers();
  const maker = await openMaker(context);

  const connect = async (token: string) =>
    await connectSkills(ADA, { source: SOURCE, token }, maker.readers);

  await assert.rejects(connect("wrong"), { code: "BAD_REQUEST", message: /accept that token/u });
  assert.deepEqual(await connectedSkills(ADA.id), []);

  await connect(TOKEN);
  await assert.rejects(connect("wrong"), { code: "BAD_REQUEST" });

  const skills = await memberSkills(ADA, maker.readers);
  assert.equal(skills.length, 1);

  maker.answer = { body: {}, status: 403 };
  await assert.rejects(connect(TOKEN), { message: /confirm your membership/u });
});

test("a membership that ends, or a maker that fails, opens nothing", async (context) => {
  await addUsers();
  const maker = await openMaker(context);
  await connectSkills(ADA, { source: SOURCE, token: TOKEN }, maker.readers);

  const unsafe = {
    skills: [{ files: [{ content: base64("x"), path: "../SKILL.md" }], name: "craft" }],
  };

  const failures: Maker["answer"][] = [
    { body: {}, status: 403 },
    { body: {}, status: 500 },
    { body: SKILLS, location: "https://elsewhere.example/", status: 302 },
    { body: { skills: "none" }, status: 200 },
    { body: unsafe, status: 200 },
  ];

  for (const answer of failures) {
    maker.answer = answer;
    // oxlint-disable-next-line no-await-in-loop -- each case sets the one maker's answer
    assert.deepEqual(await memberSkills(ADA, maker.readers), []);
  }
});

test("disconnecting forgets the token, and so does deleting the account", async (context) => {
  await addUsers();
  const { readers } = await openMaker(context);
  const connect = async () => await connectSkills(ADA, { source: SOURCE, token: TOKEN }, readers);

  await connect();
  assert.deepEqual(await disconnectSkills(ADA, SOURCE), { source: SOURCE });
  assert.deepEqual(await memberSkills(ADA, readers), []);
  await assert.rejects(disconnectSkills(ADA, SOURCE), { code: "NOT_FOUND" });

  await connect();
  await getDb().delete(user).where(eq(user.id, ADA.id));
  assert.equal(await getDb().$count(skillToken), 0);
});
