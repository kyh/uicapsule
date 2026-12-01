---
name: practices-orpc
description: How this repo does oRPC and the public docs each convention follows (the contract, its package and the RPC route). Use before changing the API contract, a router, the RPC route or an oRPC client, so the change follows the current upstream guide.
---

# oRPC practices

How this repo does it, and the public guide each choice follows. Each row is a convention, where it lives, and the upstream page that documents it.

- **Read the linked page before you build.** The link is the source of truth, not the row. If upstream has moved on, follow upstream and update the row.
- **Change the row with the code.** Adopting, dropping or changing a convention changes its row in the same commit.
- **No row without a link.** Where upstream is silent, the row says what the choice rests on instead.

| Practice | Where | Upstream |
| --- | --- | --- |
| Contract-first: `@repo/contract` defines inputs and outputs in zod with `oc`; `@repo/service` implements it. | `packages/contract`, `packages/service` | [Define contract](https://orpc.dev/docs/contract-first/define-contract) |
| The contract is its own package with no dependency on the server or the database, so the web app and the extension both import it. | `packages/contract/package.json` | [Monorepo setup](https://orpc.dev/docs/best-practices/monorepo-setup) |
| The RPC route serves `RPCHandler`, which matches no GET by default: a GET falls through to the route's 404, so a cross-site navigation cannot invoke a procedure. The route checks `Origin` itself before the handler runs. | `apps/web/src/app/api/orpc/[[...rest]]/route.ts` | [RPC handler](https://orpc.dev/docs/rpc-handler) |
