---
name: practices-better-auth
description: How this repo does better-auth and the public docs each convention follows (the auth instance, base URL, secret and rate limiting). Use before changing how better-auth is set up or where its URL and client IP come from, so the change follows the current upstream guide.
---

# better-auth practices

How this repo does it, and the public guide each choice follows. Each row is a convention, where it lives, and the upstream page that documents it.

- **Read the linked page before you build.** The link is the source of truth, not the row. If upstream has moved on, follow upstream and update the row.
- **Change the row with the code.** Adopting, dropping or changing a convention changes its row in the same commit.
- **No row without a link.** Where upstream is silent, the row says what the choice rests on instead.

| Practice | Where | Upstream |
| --- | --- | --- |
| The Next route hands requests to the instance's handler through `toNextJsHandler`. | `apps/web/src/app/api/auth/[...all]/route.ts` | [Next.js integration](https://www.better-auth.com/docs/integrations/next) |
| The instance is built on first use (`getAuth()`), not at module load, so importing server code never constructs it during a build. better-auth's docs are silent on lazy construction; the handler signature they document accepts it. | `packages/service/src/auth/auth.ts` | [Next.js integration](https://www.better-auth.com/docs/integrations/next) |
| The base URL is the object form on Vercel (`allowedHosts` for the deployment and branch hosts, with a `fallback`), else `BETTER_AUTH_URL`, else localhost. | `packages/service/src/auth/base-url.ts` | [Options](https://www.better-auth.com/docs/reference/options) |
| The secret is `BETTER_AUTH_SECRET`, read through the env schema. `pnpm bootstrap` writes a fresh random one into `.env`; the value in `.env.example` is public. | `packages/service/src/env.ts`, `scripts/bootstrap.ts` | [Options](https://www.better-auth.com/docs/reference/options) |
| Rate limiting is on, stored in the database, and trusts only a client-IP header the platform sets on every request: `x-vercel-forwarded-for`, and only on Vercel. Elsewhere it keeps better-auth's default. The hourly allowances key on the same address (`clientAddressOf`). Public client registration (`/oauth2/register`) is held to 3 a minute through the provider plugin's own `rateLimit.register`. | `packages/service/src/auth/auth.ts`, `packages/service/src/auth/client-ip.ts` | [Rate limit](https://www.better-auth.com/docs/concepts/rate-limit), [Vercel request headers](https://vercel.com/docs/headers/request-headers) |
| Errors better-auth can't hand back to an app redirect to the app's own `/auth/error` page (`onAPIError.errorURL`), not its built-in page, which in production only redirects to `/?error=`. The page maps known codes to its own copy and never shows `error_description`, which anyone can write into the URL. | `packages/service/src/auth/auth.ts`, `apps/web/src/app/(main)/(auth)/auth/error/page.tsx` | [Options: onAPIError](https://www.better-auth.com/docs/reference/options#onapierror) |
| `/mcp` mixes anonymous and OAuth tools: each states `securitySchemes`, a 401 repeats its challenge in the body as `mcp/www_authenticate`, and the plugin declares `mixed` auth. Upstream shows that body on a plain tool error and is silent on a 401 carrying it. | `apps/web/src/lib/agent/mcp-sign-in.ts`, `apps/openai-plugin/mcp.json` | [OpenAI: authentication](https://developers.openai.com/apps-sdk/build/auth) |
| Claude is an OpenID provider through `genericOAuth` and Anthropic's discovery document: a confidential client (`client_secret_post`), PKCE, `openid email profile`, an ID token checked against Anthropic's keys and nonce, a callback without Claude's `iss` refused, and Claude signs in only on an address Claude verified that is ASCII, refused in `user.validateUserInfo` (sign-up, link and sign-in alike), so no account is made on, or linked by, an unproved address. `idp_hint=claude` on the MCP authorize URL opens the login page on Claude's own button; the consent screen names the redirect host. | `packages/service/src/auth/claude-sign-in.ts`, `apps/web/src/lib/claude-sign-in.ts`, `apps/web/src/app/(main)/(auth)/_components/auth-form.tsx` | [Generic OAuth](https://www.better-auth.com/docs/plugins/generic-oauth), [Sign up from your connector](https://platform.claude.com/docs/en/manage-claude/oauth-apps/sign-in-from-your-connector), [Claude buttons](https://platform.claude.com/docs/en/manage-claude/oauth-apps/buttons) |
