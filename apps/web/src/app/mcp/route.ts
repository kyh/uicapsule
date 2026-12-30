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
import { McpRegistrar } from "@orpc/mcp";
import { galleryHtml } from "@repo/mcp-app";
import { AUTH_ISSUER, MCP_RESOURCE } from "@repo/service/auth";
import { clientAddress } from "@repo/service/hourly-allowance";
import type { AccountHolder } from "@repo/service/account/account-holder";
import { memberSkills } from "@repo/service/skill/skill-service";
import { accountForApp } from "@repo/service/user/account-service";
import { z } from "zod";

import {
  galleryResource,
  galleryResourceContents,
  galleryResourceMeta,
} from "#/lib/agent/mcp-app.ts";
import { serverInstructions } from "#/lib/agent/mcp-catalog.ts";
import { refuseUnknownArguments } from "#/lib/agent/mcp-arguments.ts";
import { fixedLists } from "#/lib/agent/mcp-capabilities.ts";
import { guideErrors } from "#/lib/agent/mcp-guidance.ts";
import { referenceImageContent } from "#/lib/agent/mcp-reference-images.ts";
import { withSignInResult } from "#/lib/agent/mcp-sign-in.ts";
import { referenceInstructions } from "#/lib/agent/mcp-references.ts";
import { publishInstructions } from "#/lib/agent/mcp-publish.ts";
import { asksForSkills, servableSkills } from "#/lib/agent/mcp-member-skills.ts";
import {
  MEMBER_SKILL_CACHE_HINT,
  REPO_SKILLS,
  SKILL_CACHE_HINT,
  SKILL_LIST_CACHE_HINT,
  SKILLS_EXTENSION,
  skillCatalog,
  skillUri,
} from "#/lib/agent/mcp-skills.ts";
import type { Skill } from "#/lib/agent/mcp-skills.ts";
import { getRepoSkills } from "#/lib/content/content-data.ts";

import { accountTools, callsAccountTool } from "./account-tools.ts";
import { catalogTools } from "./catalog-tools.ts";
import { reportTools } from "./report-tools.ts";

const interceptors = { clientInterceptors: [guideErrors, refuseUnknownArguments] };

const registerSkills = async (server: McpServer, own: Skill[]) => {
  const skills = [...(await getRepoSkills(REPO_SKILLS)), ...own];
  const members = new Set(own);
  const catalog = await skillCatalog(skills);

  server.server.registerCapabilities({ extensions: { [SKILLS_EXTENSION]: {} }, resources: {} });

  for (const skill of skills) {
    const cacheHint = members.has(skill) ? MEMBER_SKILL_CACHE_HINT : SKILL_CACHE_HINT;

    for (const file of skill.files) {
      const uri = skillUri(skill, file.path);
      const isSkill = file.path === "SKILL.md";

      server.registerResource(
        isSkill ? skill.name : `${skill.name}/${file.path}`,
        uri,
        {
          cacheHint,
          description: isSkill ? skill.description : undefined,
          mimeType: file.mimeType,
        },
        () => ({ contents: [{ mimeType: file.mimeType, text: file.text, uri }] }),
      );
    }
  }

  server.server.setRequestHandler(
    "skills/list",
    { params: z.looseObject({ cursor: z.string().optional() }) },
    () => ({ resultType: "complete", skills: catalog, ...SKILL_LIST_CACHE_HINT }),
  );

  server.server.setRequestHandler(
    "skills/get",
    { params: z.looseObject({ uri: z.string() }) },
    ({ uri }) => {
      const skill = catalog.find((entry) => entry.uri === uri);

      if (!skill) {
        throw new ProtocolError(-32_602, `No skill at ${uri}. Call skills/list for them.`);
      }

      return { resultType: "complete", skill, ...SKILL_LIST_CACHE_HINT };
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

const createServer = async (
  publisher: AccountHolder | null,
  payer: string,
  ownSkills: Skill[] = [],
) => {
  const server = new McpServer(
    { name: "uicapsule", version: "1.0.0" },
    {
      capabilities: fixedLists,
      instructions: `${serverInstructions} ${publishInstructions} ${referenceInstructions}`,
    },
  );

  const catalog = await new McpRegistrar(catalogTools(publisher, payer), interceptors).register(
    server,
  );

  await new McpRegistrar(accountTools(publisher), interceptors).register(server);

  await new McpRegistrar(
    reportTools({ client: payer, signedIn: publisher !== null }),
    interceptors,
  ).register(server);

  withImages(catalog.tools.get_ui_details);
  await registerSkills(server, ownSkills);
  registerGallery(server);

  return server;
};

const tokenClaims = z.object({ azp: z.string().min(1), sub: z.string().min(1) });

const anonymous = createMcpHandler(
  async ({ requestInfo }) =>
    await createServer(null, clientAddress(requestInfo?.headers ?? new Headers())),
);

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

    const ownSkills = (await asksForSkills(request))
      ? servableSkills(await memberSkills(publisher))
      : [];

    return await createMcpHandler(
      async () => await createServer(publisher, `user:${publisher.id}`, ownSkills),
    ).fetch(request);
  },
);

const serve = async (request: Request) =>
  originValidationResponse(request, [new URL(request.url).hostname]) ??
  (request.headers.has("authorization") || (await callsAccountTool(request))
    ? await withSignInResult(request.clone(), await signedIn(request))
    : await anonymous.fetch(request));

/** A visitor's request imports its link's media before it is filed, so the answer can wait on a slow site. */
export const maxDuration = 300;

export { serve as GET, serve as POST };
