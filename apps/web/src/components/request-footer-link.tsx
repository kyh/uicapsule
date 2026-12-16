"use client";

import { FooterLink } from "#/components/footer-link.tsx";
import { authClient } from "#/lib/auth-client.ts";

/** Signed in, Request opens the add-reference page; signed out, it files a gallery request. */
export const RequestFooterLink = () => {
  const { data: session } = authClient.useSession();

  return <FooterLink href={session ? "/references/new" : "/request"}>Request</FooterLink>;
};
