"use client";

import { useState } from "react";
import { Button } from "@repo/ui/components/button";
import { Input } from "@repo/ui/components/input";

import { authClient } from "#/lib/auth-client.ts";

/** Claims the account's username, which its components' addresses carry and which never changes. */
export const ClaimUsername = ({ onClaimed }: { onClaimed: () => void }) => {
  const [username, setUsername] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const claim = async () => {
    setPending(true);
    const result = await authClient.updateUser({ username });
    setPending(false);

    if (result.error) {
      setError(result.error.message ?? "That username isn't available.");

      return;
    }

    onClaimed();
  };

  return (
    <form
      className="flex flex-col gap-3 rounded-lg border p-5"
      onSubmit={(event) => {
        event.preventDefault();
        void claim();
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
        <Button type="submit" loading={pending} disabled={username === ""}>
          Claim
        </Button>
      </div>
      {error === null ? null : <p className="text-destructive text-xs">{error}</p>}
    </form>
  );
};
