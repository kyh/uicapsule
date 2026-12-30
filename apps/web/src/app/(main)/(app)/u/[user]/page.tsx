import { Suspense } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { handleSchema } from "@repo/contract/reference/component-schema";
import { AGENT_BUILDS_PER_MONTH } from "@repo/contract/reference/reference-schema";
import { listPublished } from "@repo/service/reference/component-publish";
import type { AccountHolder } from "@repo/service/account/account-holder";
import { publicComponents } from "@repo/service/reference/component-showcase";
import { publicReferences } from "@repo/service/reference/reference-showcase";
import { listReferenceSummaries } from "@repo/service/reference/reference-service";
import { Button } from "@repo/ui/components/button";

import { WireframeLoader } from "#/components/wireframe-loader.tsx";
import { canonicalAlternates } from "#/lib/agent/page-metadata.ts";
import { pageSession } from "#/lib/page-session.ts";

import { OwnerFeed } from "./owner-feed.tsx";
import { PublicFeed } from "./public-feed.tsx";

import type { Metadata } from "next";

interface ProfileProps {
  params: Promise<{ user: string }>;
}

export const generateMetadata = async ({ params }: ProfileProps) => {
  const { user } = await params;

  return {
    alternates: canonicalAlternates(`/u/${user}`),
    description: `Components and references @${user} made public on UICapsule.`,
    title: `@${user}`,
  } satisfies Metadata;
};

const ProfileHeader = ({ children, handle }: { children?: ReactNode; handle: string }) => (
  <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-8 lg:py-12">
    <h1 className="text-3xl leading-snug lg:text-4xl">@{handle}</h1>
    {children}
  </header>
);

const OwnerProfile = async ({ handle, owner }: { handle: string; owner: AccountHolder }) => {
  const admin = owner.role === "admin";

  const [components, references] = await Promise.all([
    listPublished(owner),
    listReferenceSummaries(owner),
  ]);

  return (
    <>
      <ProfileHeader handle={handle}>
        <Button
          size="sm"
          variant="outline"
          nativeButton={false}
          render={<Link href="/references/new" />}
        >
          New reference
        </Button>
        <p className="text-muted-foreground w-full text-xs">
          What you save and build is private until you make it public.{" "}
          {admin ? (
            "As the admin, the UICapsule agent builds your references into pull requests on the repo, with no monthly limit."
          ) : (
            <>
              The UICapsule agent builds {AGENT_BUILDS_PER_MONTH} references a month into your
              account. Build the rest with your own agent over{" "}
              <Link className="underline" href="/install/mcp">
                MCP
              </Link>
              .
            </>
          )}
        </p>
      </ProfileHeader>
      <OwnerFeed components={components} handle={handle} references={references} />
    </>
  );
};

const PublicProfile = async ({ handle }: { handle: string }) => {
  const [components, references] = await Promise.all([
    publicComponents(handle),
    publicReferences(handle),
  ]);

  if (components.length === 0 && references.length === 0) {
    notFound();
  }

  return (
    <>
      <ProfileHeader handle={handle} />
      <PublicFeed components={components} references={references} />
    </>
  );
};

const Profile = async ({ params }: ProfileProps) => {
  const { user } = await params;
  const handle = handleSchema.safeParse(user);

  if (!handle.success) {
    notFound();
  }

  const session = await pageSession();

  return session?.user.username === handle.data ? (
    <OwnerProfile handle={handle.data} owner={session.user} />
  ) : (
    <PublicProfile handle={handle.data} />
  );
};

const ProfileLoader = () => (
  <>
    <div className="px-4 py-8 text-3xl lg:py-12 lg:text-4xl">
      <WireframeLoader className="h-[1.375em] w-48" />
    </div>
    <div className="rule-t flex flex-1 p-4">
      <WireframeLoader className="flex-1" />
    </div>
  </>
);

const Page = ({ params }: ProfileProps) => (
  <main className="flex min-h-[calc(100dvh-(--spacing(16)))] flex-col">
    <Suspense fallback={<ProfileLoader />}>
      <Profile params={params} />
    </Suspense>
  </main>
);

export default Page;
