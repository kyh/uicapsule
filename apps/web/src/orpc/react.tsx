"use client";

import { createORPCClient } from "@orpc/client";
import { RPCLink } from "@orpc/client/fetch";
import { createTanstackQueryUtils } from "@orpc/tanstack-query";
import { QueryClientProvider } from "@tanstack/react-query";

import type { ContractClient } from "@repo/contract";
import type { QueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { isDevelopment, serverOrigin } from "#/lib/env.ts";
import { createQueryClient } from "./query-client.ts";

let browserQueryClient: QueryClient | undefined;

const getQueryClient = () => {
  if (typeof window === "undefined") {
    return createQueryClient();
  }

  return (browserQueryClient ??= createQueryClient());
};

const getBaseUrl = () => {
  if (typeof window !== "undefined") {
    return window.location.origin;
  }

  return serverOrigin();
};

const link = new RPCLink({
  headers: () => ({ "x-orpc-source": "nextjs-react" }),
  interceptors: [
    async (options) => {
      try {
        return await options.next();
      } catch (error) {
        if (isDevelopment) {
          console.error(error);
        }

        throw error;
      }
    },
  ],
  origin: getBaseUrl,
  url: "/api/orpc",
});

export const client: ContractClient = createORPCClient(link);

export const orpc = createTanstackQueryUtils(client);

export const ORPCReactProvider = (props: { children: ReactNode }) => {
  const queryClient = getQueryClient();

  return <QueryClientProvider client={queryClient}>{props.children}</QueryClientProvider>;
};
