"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Account, ConnectedApp } from "@repo/contract/user/user-contract";
import { alertDialog } from "@repo/ui/lib/alert-dialog";
import { Button } from "@repo/ui/components/button";
import { Empty, EmptyDescription } from "@repo/ui/components/empty";
import { toast } from "@repo/ui/components/toast";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { authClient } from "#/lib/auth-client.ts";
import { authFailureOf } from "#/lib/auth-failure.ts";
import { WireframeLoader } from "#/components/wireframe-loader.tsx";
import { orpc } from "#/orpc/react.tsx";

import { ClaimUsername } from "../_components/claim-username.tsx";
import { MemberSkills } from "./member-skills.tsx";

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
      <h2 className="font-semibold">{title}</h2>
      {description === undefined ? null : (
        <p className="text-muted-foreground text-sm">{description}</p>
      )}
    </div>
    {children}
  </section>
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

  const remove = useMutation({
    mutationFn: async () => await authClient.deleteUser(),
    networkMode: "always",
    onError: (error) => {
      const failure = authFailureOf(error);

      toast.error(
        failure?.code === "SESSION_EXPIRED"
          ? "Sign in again, then delete: deleting needs a sign-in from the last day."
          : (failure?.message ?? "Your account wasn’t deleted. Try again."),
      );
    },
    onSuccess: () => {
      toast.success("Your account is deleted.");
      router.push("/");
    },
  });

  return (
    <div>
      <Button
        variant="destructive"
        onClick={() => {
          alertDialog.open("Delete your account?", {
            action: {
              destructive: true,
              label: "Delete account",
              onClick: async () => {
                await Promise.allSettled([remove.mutateAsync()]);
              },
            },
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

const SKILLS_DESCRIPTION =
  "Skills you pay for elsewhere. Only agents signed in to your account get them over MCP.";

const DELETE_DESCRIPTION = "Removes your account and everything in it, files included.";

export const SettingsLoader = () => (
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
    <Section title="Private skills" description={SKILLS_DESCRIPTION}>
      <WireframeLoader className="h-59" />
    </Section>
    <Section title="Delete account" description={DELETE_DESCRIPTION}>
      <WireframeLoader className="h-8 w-28" />
    </Section>
  </>
);

/** The signed-in account's settings, starting from the account the server read. */
export const SettingsView = ({ initialAccount }: { initialAccount: Account }) => {
  const session = authClient.useSession();
  const account = useQuery(orpc.user.account.queryOptions({ initialData: initialAccount }));
  const { apps, builds, skills, username } = account.data;

  return (
    <>
      <Section title="Username" description={username === null ? undefined : USERNAME_DESCRIPTION}>
        {username === null ? (
          <ClaimUsername
            onClaimed={() => {
              void session.refetch();
              void account.refetch();
            }}
          />
        ) : (
          <Link className="w-fit text-sm underline" href={`/u/${username}`}>
            @{username}
          </Link>
        )}
      </Section>
      <Section
        title="UICapsule agent builds"
        description={`${builds.perMonth} a month, for your references. Resets ${utcDateFormat.format(builds.resetsAt)}.`}
      >
        <p className="text-sm">
          {builds.left} of {builds.perMonth} left this month
        </p>
      </Section>
      <Section title="Connected apps" description={APPS_DESCRIPTION}>
        {apps.length === 0 ? (
          <Empty variant="outline">
            <EmptyDescription>
              None yet. <Link href="/install/mcp">Connect an agent</Link>.
            </EmptyDescription>
          </Empty>
        ) : (
          <ul className="bg-card divide-y rounded-xl border">
            {apps.map((app) => (
              <AppRow key={app.clientId} app={app} />
            ))}
          </ul>
        )}
      </Section>
      <Section title="Private skills" description={SKILLS_DESCRIPTION}>
        <MemberSkills skills={skills} />
      </Section>
      <Section title="Delete account" description={DELETE_DESCRIPTION}>
        <DeleteAccount />
      </Section>
    </>
  );
};
