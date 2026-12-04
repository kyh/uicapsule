import { mcp } from "@orpc/mcp";
import { ORPCError, os } from "@orpc/server";
import {
  ideaRefSchema,
  createIdeaSchema,
  prepareIdeaSchema,
} from "@repo/contract/idea/idea-schema";
import {
  buildIdea,
  createIdea,
  getIdea,
  listIdeas,
  prepareIdea,
  removeIdea,
} from "@repo/service/idea/idea-service";
import type { Publisher } from "@repo/service/component/component-publish";

import { SIGN_IN_NOTE, uploadCommand } from "#/lib/agent/mcp-publish.ts";

const reads = { destructiveHint: false, openWorldHint: false, readOnlyHint: true };
const writes = { destructiveHint: false, openWorldHint: false };

/** The idea tools, named so the route can tell a call to one before it reads a token. */
export const IDEA_TOOL_NAMES = [
  "build_idea",
  "delete_idea",
  "get_idea",
  "list_ideas",
  "save_idea",
  "start_idea",
] as const;

/**
 * The idea tools for the signed-in account, or for nobody: the route answers a call to one
 * without a token with a sign-in challenge before it reaches a handler.
 */
export const ideaTools = (signedIn: Publisher | null) => {
  const account = () => {
    if (!signedIn) {
      throw new ORPCError("UNAUTHORIZED", { message: "Sign in to use your ideas." });
    }

    return signedIn;
  };

  return {
    build_idea: os
      .meta(
        mcp.tool({
          annotations: { ...writes, idempotentHint: false },
          description: `${SIGN_IN_NOTE} Have the UICapsule agent build one of the account's ideas and publish it, private, into the account; it counts against the account's monthly agent builds. For an admin it builds the idea into a pull request on the UICapsule repository instead, with no monthly limit. get_idea shows its progress, and the pull request once it is open. Only when the user asks the UICapsule agent to build it rather than you.`,
          title: "Build idea",
        }),
      )
      .input(ideaRefSchema)
      .handler(async ({ input }) => await buildIdea(account(), input.id)),

    delete_idea: os
      .meta(
        mcp.tool({
          annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: false },
          description: `${SIGN_IN_NOTE} Delete one idea and its files for good.`,
          title: "Delete idea",
        }),
      )
      .input(ideaRefSchema)
      .handler(async ({ input }) => await removeIdea(account(), input.id)),

    get_idea: os
      .meta(
        mcp.tool({
          annotations: reads,
          description: `${SIGN_IN_NOTE} Get one idea: its name, note, references, the page it came from with the element's selector and HTML when there is one, its build status, and the URL of each file (screenshots and videos). Open the files to see what to build.`,
          title: "Get idea",
        }),
      )
      .input(ideaRefSchema)
      .handler(async ({ input }) => await getIdea(account(), input.id)),

    save_idea: os
      .meta(
        mcp.tool({
          annotations: { ...writes, idempotentHint: false },
          description: `${SIGN_IN_NOTE} Save an idea once start_idea's uploads are done: what the user saw, their note, links to where they saw it, and the page it came from. It goes into the account's ideas. Returns the saved idea.`,
          title: "Save idea",
        }),
      )
      .input(createIdeaSchema)
      .handler(async ({ input }) => await createIdea(account(), input)),

    start_idea: os
      .meta(
        mcp.tool({
          annotations: { ...writes, idempotentHint: false },
          description: `${SIGN_IN_NOTE} Start saving an idea: name its screenshots or recordings (up to three, images or videos) and get an idea id and one signed upload URL, with the curl command that uses it, per file. Pass no files for an idea that is only links. Then call save_idea with the id.`,
          title: "Start idea",
        }),
      )
      .input(prepareIdeaSchema)
      .handler(async ({ input }) => {
        const { id, uploads } = await prepareIdea(account(), input, new Headers());

        return {
          id,
          uploads: uploads.map((upload) => ({
            ...upload,
            command: uploadCommand({ ...upload, path: upload.name }),
          })),
        };
      }),

    list_ideas: os
      .meta(
        mcp.tool({
          annotations: reads,
          description: `${SIGN_IN_NOTE} List this account's ideas, newest first: id, name, note, page address, first file's URL and build status. Call get_idea for the rest.`,
          title: "List ideas",
        }),
      )
      .handler(async () => {
        const ideas = await listIdeas(account());

        return ideas.map(({ build, createdAt, description, files, id, name, source }) => ({
          build: build?.status ?? "saved",
          createdAt,
          description,
          id,
          name,
          pageUrl: source?.url ?? null,
          preview: files[0]?.url ?? null,
        }));
      }),
  };
};
