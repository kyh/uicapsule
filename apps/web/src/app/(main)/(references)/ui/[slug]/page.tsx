import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { ORPCError } from "@orpc/server";
import {
  REFERENCE_ID_PREFIX,
  referenceIdSchema,
  referenceSlug,
} from "@repo/contract/reference/reference-schema";
import { publicReference } from "@repo/service/reference/reference-showcase";
import { getReference } from "@repo/service/reference/reference-service";

import { ComponentWorkspace } from "#/app/(main)/(references)/_components/component-workspace.tsx";
import { readInstallTab } from "#/app/(main)/(references)/_components/install-tab-cookie.ts";
import { InstallTabProvider } from "#/app/(main)/(references)/_components/install-tab-store.tsx";
import {
  PublicReferenceWorkspace,
  ReferenceWorkspace,
} from "#/app/(main)/(references)/_components/reference-workspace.tsx";
import { JsonLd } from "#/components/json-ld.tsx";
import { WireframeLoader } from "#/components/wireframe-loader.tsx";
import {
  canonicalAlternates,
  ogVideo,
  pageOpenGraph,
  pageTwitter,
  shareCardImage,
} from "#/lib/agent/page-metadata.ts";
import { buildComponentGraph } from "#/lib/agent/structured-data.ts";
import { getAllComponents } from "#/lib/references/component-data.ts";
import { loginHref } from "#/lib/next-path.ts";
import { pageSession } from "#/lib/page-session.ts";
import { componentVideo } from "#/lib/references/social-video.ts";

import type { Metadata } from "next";

type Props = Pick<PageProps<"/ui/[slug]">, "params">;

export const generateStaticParams = async () => {
  const all = await getAllComponents();

  return all.map((c) => ({ slug: c.slug }));
};

const referenceMetadata = {
  robots: { follow: false, index: false },
  title: "Reference",
} satisfies Metadata;

export const generateMetadata = async ({ params }: Props) => {
  const { slug } = await params;

  if (slug.startsWith(REFERENCE_ID_PREFIX)) {
    return referenceMetadata;
  }

  const all = await getAllComponents();
  const component = all.find((c) => c.slug === slug);

  if (!component) {
    return { alternates: canonicalAlternates(`/ui/${slug}`) } satisfies Metadata;
  }

  const { description } = component;
  const video = componentVideo(component);
  const image = shareCardImage(`/ui/${component.slug}`, component.name);

  return {
    alternates: canonicalAlternates(`/ui/${component.slug}`),
    description,
    openGraph: pageOpenGraph(`/ui/${component.slug}`, {
      description,
      image,
      title: component.name,
      videos: video ? ogVideo(video.contentUrl, video.width, video.height) : undefined,
    }),
    title: component.name,
    twitter: pageTwitter({ description, image, title: component.name }),
  } satisfies Metadata;
};

const readOwnReference = async (owner: { id: string }, id: string) => {
  try {
    return await getReference(owner, id);
  } catch (error) {
    if (error instanceof ORPCError && error.code === "NOT_FOUND") {
      return null;
    }

    throw error;
  }
};

const SavedReference = async ({ id }: { id: string }) => {
  const session = await pageSession();
  const own = session && (await readOwnReference(session.user, id));
  const shared = own ? null : await publicReference(id);

  if (shared) {
    return <PublicReferenceWorkspace reference={shared} />;
  }

  if (!session) {
    redirect(loginHref(`/ui/${referenceSlug(id)}`));
  }

  return <ReferenceWorkspace id={id} handle={session.user.username ?? ""} initialData={own} />;
};

const Content = async ({ params }: Props) => {
  const { slug } = await params;

  if (slug.startsWith(REFERENCE_ID_PREFIX)) {
    const reference = referenceIdSchema.safeParse(slug);

    if (!reference.success) {
      notFound();
    }

    return <SavedReference id={reference.data} />;
  }

  const feed = await getAllComponents();
  const component = feed.find((c) => c.slug === slug);

  if (!component) {
    notFound();
  }

  return (
    <>
      <JsonLd node={buildComponentGraph(component, componentVideo(component))} />
      <InstallTabProvider tab={readInstallTab()}>
        <ComponentWorkspace initialSlug={slug} feed={feed} />
      </InstallTabProvider>
    </>
  );
};

const WorkspaceSkeleton = () => (
  <div className="h-[calc(100dvh-(--spacing(16)))] border-t p-3">
    <WireframeLoader className="size-full" />
  </div>
);

const Page = ({ params }: Props) => (
  <main className="relative">
    <Suspense fallback={<WorkspaceSkeleton />}>
      <Content params={params} />
    </Suspense>
  </main>
);

export default Page;
