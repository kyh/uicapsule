import { z } from "zod";

import type { ContractClient } from "../index.ts";
import type { CreateIdeaInput } from "./idea-schema.ts";

const uploadErrorSchema = z.object({ error: z.string() });

type Fetch = (input: string, init: RequestInit) => Promise<Response>;

const upload = async (put: Fetch, url: string, contentType: string, file: File) => {
  const response = await put(url, {
    body: file,
    credentials: "omit",
    headers: { "content-type": contentType },
    method: "PUT",
  });

  if (!response.ok) {
    const body = uploadErrorSchema.safeParse(await response.json().catch(() => null));

    throw new Error(body.success ? body.data.error : `Couldn't upload ${file.name}. Try again.`);
  }
};

/**
 * Saves an idea the one way every client does: `idea.prepare` for an id and a signed URL per file,
 * a `PUT` of each file to its URL, then `idea.create`. Each file is stored under its own name, so
 * name them apart. Throws the API's error, or the upload route's message when a file is refused.
 */
export const saveIdea = async (
  idea: Omit<CreateIdeaInput, "files" | "id"> & { files: File[] },
  {
    client,
    fetch: put = fetch,
  }: {
    client: { idea: Pick<ContractClient["idea"], "create" | "prepare"> };
    fetch?: Fetch;
  },
) => {
  const { files, ...fields } = idea;

  const { id, uploads } = await client.idea.prepare({
    files: files.map((file) => ({ name: file.name, size: file.size })),
  });

  await Promise.all(
    uploads.map(async ({ contentType, name, url }) => {
      const file = files.find((candidate) => candidate.name === name);

      if (file) {
        await upload(put, url, contentType, file);
      }
    }),
  );

  const saved = await client.idea.create({
    ...fields,
    files: files.map((file) => file.name),
    id,
  });

  return { id, saved };
};
