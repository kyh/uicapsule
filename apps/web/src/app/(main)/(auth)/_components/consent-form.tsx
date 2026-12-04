"use client";

import { useSearchParams } from "next/navigation";
import { Button } from "@repo/ui/components/button";
import { FieldError } from "@repo/ui/components/field";
import { useMutation, useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { authClient } from "#/lib/auth-client.ts";

const continuationSchema = z.object({ url: z.string() });

const clientSchema = z.object({ client_name: z.string().optional() });

export const ConsentForm = () => {
  const params = useSearchParams();
  const clientId = params.get("client_id") ?? "";
  const { data: session } = authClient.useSession();

  const { data: clientName } = useQuery({
    enabled: clientId !== "",
    queryFn: async () => {
      const { data } = await authClient.oauth2.publicClient({ query: { client_id: clientId } });

      return clientSchema.safeParse(data).data?.client_name ?? null;
    },
    queryKey: ["oauth-client", clientId],
    retry: false,
  });

  const answer = useMutation({
    mutationFn: async (choice: "allow" | "deny") => {
      const result = await authClient.oauth2
        .consent({ accept: choice === "allow" })
        .catch(() => null);

      const next = continuationSchema.safeParse(result?.data);

      if (!next.success) {
        throw new Error(
          result?.error?.message ?? "Unable to answer. Start the sign-in again from the app.",
        );
      }

      return next.data.url;
    },
    onSuccess: (url) => {
      window.location.assign(url);
    },
  });

  const answering = answer.isPending || answer.isSuccess;
  const error = answer.error?.message;

  const app = clientName ?? "An app";

  return (
    <div className="grid gap-6">
      <div className="flex flex-col gap-2 text-center">
        <h1 className="text-lg font-light">Allow {app} to publish for you?</h1>
        <p className="text-muted-foreground text-sm text-pretty">
          {app} will be able to publish components to
          {session?.user.username !== undefined &&
          session.user.username !== null &&
          session.user.username !== ""
            ? ` @${session.user.username}`
            : " your account"}{" "}
          and list the ones you have published. It cannot read your email address.
        </p>
      </div>
      <FieldError errors={error === undefined || error === "" ? undefined : [{ message: error }]} />
      <div className="grid grid-cols-2 gap-2">
        <Button
          variant="outline"
          loading={answering && answer.variables === "deny"}
          disabled={answering}
          onClick={() => {
            answer.mutate("deny");
          }}
        >
          Deny
        </Button>
        <Button
          loading={answering && answer.variables === "allow"}
          disabled={answering}
          onClick={() => {
            answer.mutate("allow");
          }}
        >
          Allow
        </Button>
      </div>
    </div>
  );
};
