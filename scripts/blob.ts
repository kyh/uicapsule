import { readFile } from "node:fs/promises";
import { setTimeout as sleep } from "node:timers/promises";
import { BlobAccessError, del, put } from "@vercel/blob";
import { defineCommand, runMain } from "citty";
import { consola } from "consola";

import { accessHint, assetsUrl, blobHost, blobToken, contentTypeFor } from "./blob-env.ts";
import { blobEnv } from "./env.ts";

const env = blobEnv();

const withHint = async <T>(call: () => Promise<T>) => {
  try {
    return await call();
  } catch (error) {
    throw error instanceof BlobAccessError ? new Error(accessHint(env), { cause: error }) : error;
  }
};

const served = async (url: string, attempts: number) => {
  const response = await fetch(`${url}?check=${Date.now()}`, { method: "HEAD" });

  if (response.status === 200 || attempts <= 1) {
    return { status: response.status, type: response.headers.get("content-type") ?? "" };
  }

  await sleep(1000);

  return await served(url, attempts - 1);
};

const putCommand = defineCommand({
  args: {
    file: { description: "Local file to upload", required: true, type: "positional" },
    key: {
      description: "Bucket key, e.g. <slug>/<slug>.<YYYYMMDD>.mp4",
      required: true,
      type: "string",
    },
  },
  meta: {
    description: "Upload a file to a new key; an existing key is refused, never overwritten",
  },
  run: async ({ args }) => {
    const token = await blobToken(env);
    const contentType = contentTypeFor(args.file);
    const body = await readFile(args.file);

    await withHint(
      async () =>
        await put(args.key, body, { access: "public", addRandomSuffix: false, contentType, token }),
    );

    const url = `${await assetsUrl(env)}/${args.key}`;
    const { status, type } = await served(url, 15);

    if (status !== 200 || type !== contentType) {
      throw new Error(`Uploaded, but ${url} serves ${status} ${type}`);
    }

    consola.success(`${url} (${blobHost(env)}, ${status} ${type})`);
  },
});

const delCommand = defineCommand({
  args: {
    key: {
      description: "Bucket key to delete; pass more after it",
      required: true,
      type: "positional",
    },
  },
  meta: { description: "Delete one or more keys" },
  run: async ({ args }) => {
    const keys = [args.key, ...args._.filter((key) => key !== args.key)];
    const token = await blobToken(env);

    await withHint(async () => {
      await del(keys, { token });
    });

    consola.success(`Deleted ${keys.join(", ")} (${blobHost(env)})`);
  },
});

const main = defineCommand({
  meta: {
    description:
      "Upload to and delete from the uicapsule-assets Blob store, locally or in a cloud session",
  },
  subCommands: { del: delCommand, put: putCommand },
});

void runMain(main);
