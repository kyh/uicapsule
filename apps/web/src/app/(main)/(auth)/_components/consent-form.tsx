"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Button } from "@repo/ui/components/button";
import { FieldError } from "@repo/ui/components/field";
import { useMutation, useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { authClient } from "#/lib/auth-client.ts";
import { redirectHostOf } from "#/lib/redirect-host.ts";

import { AuthPanel, authAsideClassName } from "./auth-panel.tsx";

const continuationSchema = z.object({ url: z.string() });

const clientSchema = z.object({ client_name: z.string().optional() });

const grantsOf = (scopes: string[]) => [
  {
    text: "Search and open your references and components, private ones included.",
    title: "Read",
  },
  {
    text: "Save and edit references, upload builds, publish, change visibility and delete.",
    title: "Save and publish",
  },
  scopes.includes("email")
    ? { text: "See the email address you sign in with.", title: "Email" }
    : { text: "See your email address.", title: "Can't" },
];

const handleOf = (username: string | null | undefined) =>
  username === undefined || username === null || username === "" ? undefined : `@${username}`;

export const ConsentForm = () => {
  const params = useSearchParams();
  const clientId = params.get("client_id") ?? "";
  const grants = grantsOf((params.get("scope") ?? "").split(" "));
  const redirectHost = redirectHostOf(params.get("redirect_uri"));
  const { data: session } = authClient.useSession();

  const { data: clientName } = useQuery({
    enabled: clientId !== "",
    queryFn: async () => {
      const { data } = await authClient.oauth2.publicClient({
        query: { client_id: clientId },
      });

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

  const handle = handleOf(session?.user.username);

  return (
    <AuthPanel
      title={`Allow ${clientName ?? "this app"} to use your account?`}
      lead={
        <>
          {clientName ?? "It"} will act for {handle ?? "you"} over MCP.
          {redirectHost === null ? null : (
            <>
              {" "}
              Allowing sends you back to{" "}
              <span className="text-foreground wrap-anywhere">{redirectHost}</span>.
            </>
          )}
        </>
      }
      asides={
        <>
          <Button
            variant="link"
            className={authAsideClassName}
            loading={answering && answer.variables === "deny"}
            disabled={answering}
            onClick={() => {
              answer.mutate("deny");
            }}
          >
            Deny
          </Button>
          <p className="text-muted-foreground text-center text-xs leading-relaxed text-balance">
            {session === null || session === undefined ? null : (
              <>
                Signed in as{" "}
                <span className="text-foreground wrap-anywhere">{session.user.email}</span>.{" "}
              </>
            )}
            You can disconnect it any time in{" "}
            <Link className="text-foreground underline underline-offset-4" href="/settings">
              Settings
            </Link>
            .
          </p>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <dl className="bg-card divide-y rounded-xl border text-sm">
          {grants.map((grant) => (
            <div key={grant.title} className="flex flex-col gap-0.5 px-4 py-3">
              <dt className="text-foreground text-xs">{grant.title}</dt>
              <dd className="text-muted-foreground leading-relaxed text-pretty">{grant.text}</dd>
            </div>
          ))}
        </dl>
        <FieldError
          className="text-center"
          errors={error === undefined || error === "" ? undefined : [{ message: error }]}
        />
        <Button
          className="w-full"
          loading={answering && answer.variables === "allow"}
          disabled={answering}
          onClick={() => {
            answer.mutate("allow");
          }}
        >
          Allow
        </Button>
      </div>
    </AuthPanel>
  );
};
