import { definePlugin, defineRule } from "@oxlint/plugins";
import type { ESTree } from "@oxlint/plugins";

const rootName = (callee: ESTree.Expression | ESTree.Super) => {
  let node = callee;

  while (node.type === "MemberExpression") {
    node = node.object;
  }

  return node.type === "Identifier" ? node.name : undefined;
};

const hasFetchOptions = (argument: ESTree.Argument) =>
  argument.type === "ObjectExpression" &&
  argument.properties.some(
    (property) =>
      property.type === "Property" &&
      property.key.type === "Identifier" &&
      property.key.name === "fetchOptions",
  );

const noAuthFetchOptions = defineRule({
  create(context) {
    return {
      CallExpression(node) {
        if (rootName(node.callee) === "authClient" && node.arguments.some(hasFetchOptions)) {
          context.report({ messageId: "perCall", node });
        }
      },
    };
  },
  meta: {
    docs: { description: "Call authClient one way: it throws by itself." },
    messages: {
      perCall:
        "authClient already throws on every failure (lib/auth-client.ts). Drop fetchOptions, and read the failure with authFailureOf.",
    },
    type: "problem",
  },
});

const noServerActions = defineRule({
  create(context) {
    return {
      ExpressionStatement(node) {
        if (node.directive === "use server") {
          context.report({ messageId: "serverAction", node });
        }
      },
    };
  },
  meta: {
    docs: {
      description: "Mutations go through oRPC or the better-auth client, never Server Actions.",
    },
    messages: {
      serverAction:
        "No Server Actions: the site and the extension share one typed surface. Add an oRPC procedure (@repo/contract + @repo/service) or call the better-auth client.",
    },
    type: "problem",
  },
});

/** Repo-specific rules, each one a convention a review comment once had to repeat. */
const plugin = definePlugin({
  meta: { name: "uicapsule" },
  rules: {
    "no-auth-fetch-options": noAuthFetchOptions,
    "no-server-actions": noServerActions,
  },
});

export default plugin;
