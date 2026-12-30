"use client";

import { useState } from "react";
import { SKILL_SOURCES, skillSourceSchema } from "@repo/contract/user/skill-source-schema";
import type { SkillSourceId } from "@repo/contract/user/skill-source-schema";
import type { ConnectedSkills } from "@repo/contract/user/user-contract";
import { alertDialog } from "@repo/ui/lib/alert-dialog";
import { Button } from "@repo/ui/components/button";
import { FieldError } from "@repo/ui/components/field";
import { Input } from "@repo/ui/components/input";
import { toast } from "@repo/ui/components/toast";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { orpc } from "#/orpc/react.tsx";

const dateFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium" });

const useAccountRefresh = () => {
  const queryClient = useQueryClient();

  return async () => {
    await queryClient.invalidateQueries({ queryKey: orpc.user.account.key() });
  };
};

const ConnectSource = ({ source }: { source: SkillSourceId }) => {
  const [token, setToken] = useState("");
  const refresh = useAccountRefresh();
  const { name } = SKILL_SOURCES[source];

  const connect = useMutation(
    orpc.user.connectSkills.mutationOptions({
      onSuccess: async ({ skills }) => {
        toast.success(
          `${name} is connected with ${skills.length} ${skills.length === 1 ? "skill" : "skills"}.`,
        );
        await refresh();
      },
    }),
  );

  const errorId = `${source}-token-error`;

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        connect.mutate({ source, token });
      }}
    >
      <div className="flex gap-2">
        <Input
          aria-describedby={connect.isError ? errorId : undefined}
          aria-invalid={connect.isError}
          aria-label={`${name} token`}
          autoComplete="off"
          placeholder="Paste your token"
          type="password"
          value={token}
          onChange={(event) => {
            setToken(event.currentTarget.value);
            connect.reset();
          }}
        />
        <Button
          aria-label={`Connect ${name}`}
          type="submit"
          size="lg"
          loading={connect.isPending}
          disabled={token.trim() === ""}
        >
          Connect
        </Button>
      </div>
      <FieldError id={errorId} size="xs">
        {connect.error?.message}
      </FieldError>
    </form>
  );
};

const DisconnectSource = ({ source }: { source: SkillSourceId }) => {
  const refresh = useAccountRefresh();
  const { name } = SKILL_SOURCES[source];

  const disconnect = useMutation(
    orpc.user.disconnectSkills.mutationOptions({
      onError: (error) => {
        toast.error(error.message);
      },
      onSettled: refresh,
    }),
  );

  return (
    <Button
      aria-label={`Disconnect ${name}`}
      variant="outline"
      size="sm"
      loading={disconnect.isPending}
      onClick={() => {
        alertDialog.open(`Disconnect ${name}?`, {
          action: {
            label: "Disconnect",
            onClick: async () => {
              await disconnect.mutateAsync({ source });
            },
          },
          description: `This deletes your token, and your agents stop getting ${name} skills. To reconnect, paste your token again.`,
        });
      }}
    >
      Disconnect
    </Button>
  );
};

const SourceRow = ({
  connected,
  source,
}: {
  connected: ConnectedSkills | undefined;
  source: SkillSourceId;
}) => {
  const { author, name, tokenUrl } = SKILL_SOURCES[source];

  return (
    <li className="flex flex-col gap-3 p-4">
      <div className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-sm">{name}</span>
          <span className="text-muted-foreground truncate text-xs">
            {connected === undefined
              ? `By ${author}`
              : `Connected ${dateFormat.format(connected.connectedAt)}`}
          </span>
        </div>
        {connected === undefined ? (
          <a
            className="text-muted-foreground hover:text-foreground shrink-0 text-xs underline"
            href={tokenUrl}
            rel="noreferrer"
            target="_blank"
          >
            Get your token
          </a>
        ) : (
          <DisconnectSource source={source} />
        )}
      </div>
      {connected === undefined ? <ConnectSource source={source} /> : null}
    </li>
  );
};

/** Every maker whose members' skills an account can add, each with its token field or its Disconnect. */
export const MemberSkills = ({ skills }: { skills: ConnectedSkills[] }) => (
  <ul className="bg-card divide-y rounded-xl border">
    {skillSourceSchema.options.map((source) => (
      <SourceRow
        key={source}
        connected={skills.find((entry) => entry.source === source)}
        source={source}
      />
    ))}
  </ul>
);
