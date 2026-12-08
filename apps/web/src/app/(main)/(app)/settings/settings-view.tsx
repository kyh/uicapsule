"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ConnectedApp } from "@repo/contract/user/user-contract";
import { alertDialog } from "@repo/ui/components/alert-dialog";
import { Button } from "@repo/ui/components/button";
import { toast } from "@repo/ui/components/toast";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { authClient } from "#/lib/auth-client.ts";
import { WireframeLoader } from "#/components/wireframe-loader.tsx";
import { orpc } from "#/orpc/react.tsx";

import { ClaimUsername } from "../_components/claim-username.tsx";

const Section = ({
  children,
  description,
  title,
}: {
  children: ReactNode;
  description?: ReactNode;
  title: string;
}) => (
  <section className="flex flex-col gap-3">
    <div className="flex flex-col gap-1">
      <h2 className="font-medium">{title}</h2>
      {description === undefined ? null : (
        <p className="text-muted-foreground text-sm">{description}</p>
      )}
    </div>
    {children}
  </section>
);

const Loaded = ({ children }: { children: ReactNode }) => (
  <div className="arrive flex flex-col">{children}</div>
);

const dateFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium" });
const utcDateFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });

const AppRow = ({ app }: { app: ConnectedApp }) => {
  const queryClient = useQueryClient();

  const revoke = useMutation(
    orpc.user.revokeApp.mutationOptions({
      onError: (error) => {
        toast.error(error.message);
      },
      onSettled: async () => {
        await queryClient.invalidateQueries({ queryKey: orpc.user.account.key() });
      },
    }),
  );

  const name = app.name ?? app.uri ?? app.clientId;

  return (
    <li className="flex items-center justify-between gap-4 p-4">
      <div className="flex min-w-0 flex-col">
        <span className="truncate text-sm">{name}</span>
        <span className="text-muted-foreground truncate text-xs">
          {app.grantedAt === null ? "Allowed" : `Allowed ${dateFormat.format(app.grantedAt)}`}
          {app.uri === null ? null : ` · ${new URL(app.uri).host}`}
        </span>
      </div>
      <Button
        variant="outline"
        size="sm"
        loading={revoke.isPending}
        onClick={() => {
          alertDialog.open(`Disconnect ${name}?`, {
            action: {
              label: "Disconnect",
              onClick: async () => {
                await revoke.mutateAsync({ clientId: app.clientId });
              },
            },
            description:
              "It stops acting for you at once. To use it again, connect it again and allow it.",
          });
        }}
      >
        Disconnect
      </Button>
    </li>
  );
};

const DeleteAccount = () => {
  const router = useRouter();

  const remove = async () => {
    const result = await authClient.deleteUser();

    if (result.error) {
      toast.error(
        result.error.code === "SESSION_EXPIRED"
          ? "Sign in again, then delete: deleting needs a sign-in from the last day."
          : (result.error.message ?? "Your account wasn't deleted. Try again."),
      );

      return;
    }

    toast.success("Your account is deleted.");
    router.push("/");
  };

  return (
    <div>
      <Button
        variant="destructive"
        onClick={() => {
          alertDialog.open("Delete your account?", {
            action: { label: "Delete account", onClick: remove },
            description:
              "This deletes your username, your references and your components, public or private, with their files. It can't be undone.",
          });
        }}
      >
        Delete account
      </Button>
    </div>
  );
};

const USERNAME_DESCRIPTION = "Your components live under it. It can't be changed.";

const APPS_DESCRIPTION =
  "Apps, such as AI agents, you allowed to publish components or read your references over MCP.";

const DELETE_DESCRIPTION = "Removes your account and everything in it, files included.";

const SettingsLoader = () => (
  <>
    <Section title="Username" description={USERNAME_DESCRIPTION}>
      <WireframeLoader className="h-5 w-24" />
    </Section>
    <Section title="UICapsule agent builds" description="For your references, each month.">
      <WireframeLoader className="h-5 w-48" />
    </Section>
    <Section title="Connected apps" description={APPS_DESCRIPTION}>
      <WireframeLoader className="h-17.5" />
    </Section>
    <Section title="Delete account" description={DELETE_DESCRIPTION}>
      <WireframeLoader className="h-9 w-32" />
    </Section>
  </>
);

const Settings = ({ onClaimed }: { onClaimed: () => void }) => {
  const account = useQuery(orpc.user.account.queryOptions());

  if (account.data === undefined) {
    return <SettingsLoader />;
  }

  const { apps, builds, username } = account.data;

  return (
    <>
      <Section title="Username" description={username === null ? undefined : USERNAME_DESCRIPTION}>
        <Loaded>
          {username === null ? (
            <ClaimUsername
              onClaimed={() => {
                onClaimed();
                void account.refetch();
              }}
            />
          ) : (
            <Link className="w-fit text-sm underline" href={`/u/${username}`}>
              @{username}
            </Link>
          )}
        </Loaded>
      </Section>
      <Section
        title="UICapsule agent builds"
        description={`${builds.perMonth} a month, for your references. Resets ${utcDateFormat.format(builds.resetsAt)}.`}
      >
        <Loaded>
          <p className="text-sm">
            {builds.left} of {builds.perMonth} left this month
          </p>
        </Loaded>
      </Section>
      <Section title="Connected apps" description={APPS_DESCRIPTION}>
        <Loaded>
          {apps.length === 0 ? (
            <p className="text-muted-foreground rounded-lg border border-dashed p-6 text-sm">
              None yet.{" "}
              <Link className="underline" href="/install/mcp">
                Connect an agent
              </Link>
              .
            </p>
          ) : (
            <ul className="divide-y rounded-lg border">
              {apps.map((app) => (
                <AppRow key={app.clientId} app={app} />
              ))}
            </ul>
          )}
        </Loaded>
      </Section>
      <Section title="Delete account" description={DELETE_DESCRIPTION}>
        <Loaded>
          <DeleteAccount />
        </Loaded>
      </Section>
    </>
  );
};

export const SettingsView = () => {
  const { data: session, isPending, refetch } = authClient.useSession();

  if (isPending) {
    return <SettingsLoader />;
  }

  if (!session) {
    return (
      <p className="text-muted-foreground rounded-lg border border-dashed p-6 text-sm">
        <Link className="underline" href="/auth/login">
          Sign in
        </Link>{" "}
        to see your settings.
      </p>
    );
  }

  return (
    <Settings
      onClaimed={() => {
        void refetch();
      }}
    />
  );
};
