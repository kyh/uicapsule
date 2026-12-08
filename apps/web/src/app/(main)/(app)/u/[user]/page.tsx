import { Suspense } from "react";
import type { ReactNode } from "react";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { handleSchema } from "@repo/contract/component/component-schema";
import { AGENT_BUILDS_PER_MONTH } from "@repo/contract/reference/reference-schema";
import { getAuth } from "@repo/service/auth";
import { listPublished } from "@repo/service/component/component-publish";
import type { Publisher } from "@repo/service/component/component-publish";
import { publicComponents } from "@repo/service/component/component-showcase";
import { listReferenceSummaries } from "@repo/service/reference/reference-service";
import { Button } from "@repo/ui/components/button";

import { WireframeLoader } from "#/components/wireframe-loader.tsx";
import { canonicalAlternates } from "#/lib/agent/page-metadata.ts";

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
    description: `Content components published by @${user} on UICapsule.`,
    title: `@${user}`,
  } satisfies Metadata;
};

const ProfileHeader = ({ children, handle }: { children?: ReactNode; handle: string }) => (
  <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-8 lg:py-12">
    <h1 className="text-3xl leading-snug lg:text-4xl">@{handle}</h1>
    {children}
  </header>
);

const OwnerProfile = async ({ handle, owner }: { handle: string; owner: Publisher }) => {
  const admin = owner.role === "admin";

  const [components, references] = await Promise.all([
    listPublished(owner),
    listReferenceSummaries(owner),
  ]);

  return (
    <>
      <ProfileHeader handle={handle}>
        <Button size="sm" variant="outline" nativeButton={false} render={<Link href="/request" />}>
          New reference
        </Button>
        <p className="text-muted-foreground w-full text-xs">
          Only you see your references and private components.{" "}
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
      <OwnerFeed admin={admin} components={components} handle={handle} references={references} />
    </>
  );
};

const PublicProfile = async ({ handle }: { handle: string }) => {
  const components = await publicComponents(handle);

  return (
    <>
      <ProfileHeader handle={handle} />
      {components.length === 0 ? (
        <p className="rule-t text-muted-foreground flex flex-1 items-center justify-center p-6">
          Nothing public yet.
        </p>
      ) : (
        <PublicFeed components={components} />
      )}
    </>
  );
};

const Profile = async ({ params }: ProfileProps) => {
  const { user } = await params;
  const handle = handleSchema.safeParse(user);

  if (!handle.success) {
    notFound();
  }

  const session = await getAuth().api.getSession({
    headers: await headers(),
    query: { disableRefresh: true },
  });

  return (
    <div className="arrive flex flex-1 flex-col">
      {session?.user.username === handle.data ? (
        <OwnerProfile handle={handle.data} owner={session.user} />
      ) : (
        <PublicProfile handle={handle.data} />
      )}
    </div>
  );
};

const ProfileLoader = () => (
  <>
    <div className="px-4 py-8 lg:py-12">
      <WireframeLoader className="h-[1.375em] w-48 text-3xl lg:text-4xl" />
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
