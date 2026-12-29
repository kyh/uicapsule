"use client";

import { useState } from "react";
import { Button } from "@repo/ui/components/button";
import { Input } from "@repo/ui/components/input";
import { useMutation } from "@tanstack/react-query";

import { authClient } from "#/lib/auth-client.ts";
import { authFailureOf } from "#/lib/auth-failure.ts";

/** Claims the account's username, which its components' addresses carry and which never changes. */
export const ClaimUsername = ({ onClaimed }: { onClaimed: () => void }) => {
  const [username, setUsername] = useState("");

  const claim = useMutation({
    mutationFn: async (name: string) => await authClient.updateUser({ username: name }),
    networkMode: "always",
    onSuccess: onClaimed,
  });

  return (
    <form
      className="flex flex-col gap-3 rounded-lg border p-5"
      onSubmit={(event) => {
        event.preventDefault();
        claim.mutate(username);
      }}
    >
      <p className="text-sm">
        Pick a username before building. Your components live at{" "}
        <code>/u/{username === "" ? "username" : username}</code>.
      </p>
      <div className="flex gap-2">
        <Input
          aria-label="Username"
          autoComplete="username"
          placeholder="username"
          value={username}
          onChange={(event) => {
            setUsername(event.currentTarget.value.toLowerCase());
          }}
        />
        <Button type="submit" size="lg" loading={claim.isPending} disabled={username === ""}>
          Claim
        </Button>
      </div>
      {claim.error === null ? null : (
        <p className="text-destructive text-xs">
          {authFailureOf(claim.error)?.message ?? "Couldn’t claim that username. Try again."}
        </p>
      )}
    </form>
  );
};
