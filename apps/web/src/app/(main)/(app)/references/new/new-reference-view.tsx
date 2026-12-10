"use client";

import Link from "next/link";

import { WireframeLoader } from "#/components/wireframe-loader.tsx";
import { authClient } from "#/lib/auth-client.ts";

import { RequestForm } from "../../request/request-form.tsx";

/** The reference form for a signed-in account; signed out, it points to sign in or a request. */
export const NewReferenceView = () => {
  const { data: session, isPending } = authClient.useSession();

  if (isPending) {
    return <WireframeLoader className="min-h-96 flex-1" />;
  }

  if (!session) {
    return (
      <p className="text-muted-foreground rounded-lg border border-dashed p-6 text-sm">
        <Link className="underline" href="/auth/login">
          Sign in
        </Link>{" "}
        to save references, or{" "}
        <Link className="underline" href="/request">
          file a request
        </Link>{" "}
        for the gallery.
      </p>
    );
  }

  return <RequestForm />;
};
