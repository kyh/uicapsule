import { createMcpProtectedRequestHandler } from "@better-auth/mcp";
import { registerAppResource } from "@modelcontextprotocol/ext-apps/server";
import {
  McpServer,
  ProtocolError,
  createMcpHandler,
  isCallToolResult,
  originValidationResponse,
} from "@modelcontextprotocol/server";
import type { RegisteredTool } from "@modelcontextprotocol/server";
import { McpRegistrar, mcp } from "@orpc/mcp";
import { os } from "@orpc/server";
import { galleryHtml } from "@repo/mcp-app";
import { AUTH_ISSUER, MCP_RESOURCE } from "@repo/service/auth";
import type { Publisher } from "@repo/service/component/component-publish";
import { accountForApp } from "@repo/service/user/account-service";
import { track } from "@vercel/analytics/server";
import { after } from "next/server";
import { z } from "zod";

import {
  galleryResource,
  galleryResourceContents,
  galleryResourceMeta,
  galleryToolMeta,
} from "#/lib/agent/mcp-app.ts";
import { componentDetail, searchCatalog, serverInstructions } from "#/lib/agent/mcp-catalog.ts";
import { refuseUnknownArguments } from "#/lib/agent/mcp-arguments.ts";
import { fixedLists } from "#/lib/agent/mcp-capabilities.ts";
import { guideErrors, toolError } from "#/lib/agent/mcp-guidance.ts";
import { referenceImageContent } from "#/lib/agent/mcp-reference-images.ts";
import { referenceInstructions } from "#/lib/agent/mcp-references.ts";
import { publishInstructions } from "#/lib/agent/mcp-publish.ts";
import {
  REPO_SKILLS,
  SKILL_CACHE_HINT,
  SKILLS_EXTENSION,
  skillCatalog,
  skillUri,
} from "#/lib/agent/mcp-skills.ts";
import { contentElements, contentStyles } from "#/lib/content/content-categories.ts";
import { getAllContent, getRepoSkills, getShadcnRegistryItem } from "#/lib/content/content-data.ts";
import { siteConfig } from "#/lib/site-config.ts";

import { accountTools, callsAccountTool } from "./account-tools.ts";

const tagSlugs = [...contentElements, ...contentStyles].map((filter) => filter.slug);
const slugList = (filters: { slug: string }[]) => filters.map((filter) => filter.slug).join(", ");

const readCatalog = (title: string) => ({
  annotations: { destructiveHint: false, openWorldHint: false, readOnlyHint: true, title },
  title,
});

const router = {
  get_component: os
    .meta(
      mcp.tool({
        ...readCatalog("Get component"),
        description:
          "Get one component by slug: its install command, npm dependencies, and the full source of every file it ships.",
      }),
    )
    .input(
      z.object({
        slug: z
          .string()
          .describe(
            'The component\'s slug, copied exactly from the slug field of a search_components result, e.g. "card-stack". Lowercase and hyphenated; an unknown slug returns a not-found error.',
          ),
      }),
    )
    .handler(async ({ input: { slug } }) => {
      const all = await getAllContent();
      const component = all.find((c) => c.slug === slug);
      after(async () => {
        await track("mcp_get", { found: Boolean(component), slug: slug.slice(0, 100) });
      });

      if (!component) {
        throw toolError(
          "NOT_FOUND",
          `Component not found: ${slug}`,
          "Call search_components with what the component does or looks like, then call get_component with a slug it returns.",
        );
      }

      return componentDetail(component, await getShadcnRegistryItem(slug));
    }),

  search_components: os
    .meta(
      mcp.tool({
        ...readCatalog("Search components"),
        _meta: galleryToolMeta,
        description: `Search the ${siteConfig.name} catalog by what a component does or looks like. An empty query lists everything, newest first. Hosts that render MCP Apps show the results as a browsable gallery.`,
      }),
    )
    .input(
      z.object({
        limit: z
          .number()
          .int()
          .min(1)
          .max(100)
          .default(20)
          .describe("Most results to return, from 1 to 100. Defaults to 20."),
        query: z
          .string()
          .optional()
          .describe(
            'Free text describing what the component does or looks like, e.g. "rotary dial" or "ios volume slider". Each word is matched against names, slugs, tags and descriptions, and results rank by how many words match; a component matching none is left out. Omit it to list components newest first.',
          ),
        tags: z
          .array(z.enum(tagSlugs))
          .optional()
          .describe(
            `Only return components that carry every one of these tags. Kind tags: ${slugList(contentElements)}. Style tags: ${slugList(contentStyles)}.`,
          ),
      }),
    )
    .handler(async ({ input }) => {
      const results = searchCatalog(await getAllContent(), input);
      after(async () => {
        await track("mcp_search", {
          query: input.query?.slice(0, 100) ?? "",
          results: results.components.length,
          tags: input.tags?.join(",") ?? "",
        });
      });

      return {
        ...results,
        guidance:
          results.components.length === 0
            ? "No component matched. Try fewer or other words, drop tags, or omit the query to list everything."
            : undefined,
      };
    }),
};

const registrar = new McpRegistrar(router, {
  clientInterceptors: [guideErrors, refuseUnknownArguments],
});

const registerSkills = async (server: McpServer) => {
  const skills = await getRepoSkills(REPO_SKILLS);
  const catalog = await skillCatalog(skills);

  server.server.registerCapabilities({ extensions: { [SKILLS_EXTENSION]: {} }, resources: {} });

  for (const skill of skills) {
    for (const file of skill.files) {
      const uri = skillUri(skill, file.path);
      const isSkill = file.path === "SKILL.md";

      server.registerResource(
        isSkill ? skill.name : `${skill.name}/${file.path}`,
        uri,
        {
          cacheHint: SKILL_CACHE_HINT,
          description: isSkill ? skill.description : undefined,
          mimeType: "text/markdown",
        },
        () => ({ contents: [{ mimeType: "text/markdown", text: file.text, uri }] }),
      );
    }
  }

  server.server.setRequestHandler(
    "skills/list",
    { params: z.looseObject({ cursor: z.string().optional() }) },
    () => ({ resultType: "complete", skills: catalog, ...SKILL_CACHE_HINT }),
  );

  server.server.setRequestHandler(
    "skills/get",
    { params: z.looseObject({ uri: z.string() }) },
    ({ uri }) => {
      const skill = catalog.find((entry) => entry.uri === uri);

      if (!skill) {
        throw new ProtocolError(-32_602, `No skill at ${uri}. Call skills/list for them.`);
      }

      return { resultType: "complete", skill, ...SKILL_CACHE_HINT };
    },
  );
};

const registerGallery = (server: McpServer) => {
  registerAppResource(
    server,
    galleryResource.name,
    galleryResource.uri,
    { _meta: galleryResourceMeta, description: galleryResource.description },
    () => galleryResourceContents(galleryHtml),
  );
};

const withImages = (tool: RegisteredTool | undefined) => {
  if (!tool) {
    return;
  }

  const run = tool.executor;

  tool.update({
    callback: async (args, ctx) => {
      const result = await run(args, ctx);

      if (!isCallToolResult(result) || result.isError === true) {
        return result;
      }

      return {
        ...result,
        content: [...result.content, ...(await referenceImageContent(result))],
      };
    },
  });
};

const createServer = async (publisher: Publisher | null) => {
  const server = new McpServer(
    { name: "uicapsule", version: "1.0.0" },
    {
      capabilities: fixedLists,
      instructions: `${serverInstructions} ${publishInstructions} ${referenceInstructions}`,
    },
  );

  await registrar.register(server);

  const account = await new McpRegistrar(accountTools(publisher), {
    clientInterceptors: [guideErrors, refuseUnknownArguments],
  }).register(server);

  withImages(account.tools.get_reference);
  await registerSkills(server);
  registerGallery(server);

  return server;
};

const tokenClaims = z.object({ azp: z.string().min(1), sub: z.string().min(1) });

const anonymous = createMcpHandler(async () => await createServer(null));

const signedIn = createMcpProtectedRequestHandler(
  { audience: MCP_RESOURCE, issuer: AUTH_ISSUER, jwksUrl: `${AUTH_ISSUER}/jwks` },
  async (request, claims) => {
    const token = tokenClaims.safeParse(claims);

    const publisher = token.success
      ? await accountForApp(token.data.sub, token.data.azp)
      : undefined;

    if (!publisher) {
      return Response.json(
        { error: "This account no longer exists, or no longer allows this app" },
        { status: 401 },
      );
    }

    return await createMcpHandler(async () => await createServer(publisher)).fetch(request);
  },
);

const serve = async (request: Request) =>
  originValidationResponse(request, [new URL(request.url).hostname]) ??
  (request.headers.has("authorization") || (await callsAccountTool(request))
    ? await signedIn(request)
    : await anonymous.fetch(request));

export { serve as GET, serve as POST };
