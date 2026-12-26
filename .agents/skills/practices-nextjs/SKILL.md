---
name: practices-nextjs
description: How this repo does Next.js and the public docs each convention follows (typed routes, headers, background workflows, JSON-LD and content negotiation). Use before changing routes, next.config.ts, the proxy, headers or the Markdown surfaces in apps/web, so the change follows the current upstream guide.
---

# Next.js practices

How this repo does it, and the public guide each choice follows. Each row is a convention, where it lives, and the upstream page that documents it.

- **Read the linked page before you build.** The link is the source of truth, not the row. If upstream has moved on, follow upstream and update the row.
- **Change the row with the code.** Adopting, dropping or changing a convention changes its row in the same commit.
- **No row without a link.** Where upstream is silent, the row says what the choice rests on instead.

| Practice | Where | Upstream |
| --- | --- | --- |
| App code imports `#/…` with its extension (`#/lib/site-config.ts`) from `package.json` `imports`; there are no tsconfig `paths` and no `turbopack.resolveAlias`. Turbopack resolves the `imports` field itself; Next documents only `paths`, so `pnpm build` is the check. | `apps/web/package.json`, `apps/web/tsconfig.json` | [Node.js: subpath imports](https://nodejs.org/api/packages.html#subpath-imports), [Next.js: Turbopack](https://nextjs.org/docs/app/api-reference/turbopack) |
| Page, layout and route props use the generated globals (`PageProps<"/route">`, `LayoutProps<"/route">`, `RouteContext<"/route">`) from `next typegen`. | `apps/web/src/app/**` | [next CLI: typegen](https://nextjs.org/docs/app/api-reference/cli/next) |
| Baseline security headers go on every path from a synchronous `headers()`, except the preview frames, which the site frames and which send their own sandbox policy. No `Permissions-Policy`: frames inherit it, and some previews use the camera and clipboard. | `apps/web/next.config.ts`, `scripts/check-agent-endpoints.ts` | [next.config.js: headers](https://nextjs.org/docs/app/api-reference/config/next-config-js/headers) |
| Work that outlives a request is a Workflow SDK function: `"use workflow"` orchestrates, each `"use step"` does one retryable, repeatable thing, and the request only calls `start`. `waitUntil` is for best-effort work nobody waits on. The proxy skips `.well-known/workflow/`, and turbo caches the generated routes. | `packages/service/src/reference/reference-enrich.ts`, `apps/web/next.config.ts`, `apps/web/src/proxy.ts`, `apps/web/turbo.json` | [Workflow SDK: Next.js](https://workflow-sdk.dev/docs/getting-started/next), [workflows and steps](https://workflow-sdk.dev/docs/foundations/workflows-and-steps), [idempotency](https://workflow-sdk.dev/docs/foundations/idempotency) |
| A page's session read waits on `io()` first. With partial prefetching `headers()` can resolve in a prerender, which then cuts better-auth's database reads off. | `apps/web/src/lib/page-session.ts` | [io](https://nextjs.org/docs/app/api-reference/functions/io) |
| The CSP is `frame-ancestors 'none'` only. A nonce-based policy is incompatible with partial prerendering, which `cacheComponents` uses. | `apps/web/next.config.ts` | [Content Security Policy](https://nextjs.org/docs/app/guides/content-security-policy) |
| JSON-LD is an inline `<script>` set through `dangerouslySetInnerHTML` with `<` escaped, its objects checked against Schema.org by `schema-dts` types. | `apps/web/src/lib/agent/structured-data.ts`, `apps/web/src/components/json-ld.tsx` | [Guides: JSON-LD](https://nextjs.org/docs/app/guides/json-ld) |
| Markdown is negotiated from `Accept` by quality value with `negotiator`; an `Accept` that names markdown and rules out both representations gets `406`; negotiated answers carry `Vary: Accept`. | `apps/web/src/proxy.ts`, `apps/web/src/lib/agent/accept.ts` | [negotiator](https://github.com/jshttp/negotiator), RFC 9110 [§12.4.2 quality values, §12.5.1 Accept, §12.5.5 Vary, §15.5.7 406](https://www.rfc-editor.org/rfc/rfc9110.html) |
| The web app manifest is the `app/manifest.ts` metadata route (Next links it from every page), with a GET `share_target` at `/share`. No service worker: Chrome installs from the menu without one, and an empty fetch handler only slows navigation. `/share` saves to the account without a tap only when `Sec-Fetch-Site` is `none` or `same-origin`, so a link on another site can't save for its visitor, and never files a public request without a tap. Safari has no share target; `/share` itself explains the Shortcut that stands in. | `apps/web/src/app/manifest.ts`, `apps/web/src/app/(main)/(app)/share/`, `apps/web/src/lib/share-target.ts` | [Next.js: manifest.json](https://nextjs.org/docs/app/api-reference/file-conventions/metadata/manifest), [Guides: PWAs](https://nextjs.org/docs/app/guides/progressive-web-apps), [MDN: share_target](https://developer.mozilla.org/en-US/docs/Web/Manifest/Reference/share_target), [Chrome: install criteria](https://developer.chrome.com/blog/update-install-criteria) |

## Known gap

Next replays a prerender's stored headers and sets `Vary` itself on app-page responses, so HTML pages do not carry `Vary: Accept`. Markdown and `406` answers do. On Vercel this is harmless, because the proxy rewrites Markdown to a different route before any cache lookup; behind another shared cache, an HTML response could be served to a markdown request. Retest on a Next upgrade.
