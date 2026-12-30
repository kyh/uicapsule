import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { componentSlugSchema, handleSchema } from "@repo/contract/reference/component-schema";
import { referenceSlug } from "@repo/contract/reference/reference-schema";
import { publicComponent } from "@repo/service/reference/component-showcase";
import { Badge } from "@repo/ui/components/badge";

import { MediaReveal } from "#/components/media-reveal.tsx";
import { canonicalAlternates } from "#/lib/agent/page-metadata.ts";
import { assetUrl } from "#/lib/assets.ts";
import { WireframeLoader } from "#/components/wireframe-loader.tsx";
import { componentPreviewFrameSrc } from "#/lib/preview-protocol.ts";

import type { Metadata } from "next";

interface ComponentPageProps {
  params: Promise<{ slug: string; user: string }>;
}

const parseParams = async (params: ComponentPageProps["params"]) => {
  const { slug, user } = await params;
  const handle = handleSchema.safeParse(user);
  const name = componentSlugSchema.safeParse(slug);

  return handle.success && name.success ? { handle: handle.data, slug: name.data } : null;
};

export const generateMetadata = async ({ params }: ComponentPageProps) => {
  const { slug, user } = await params;

  return {
    alternates: canonicalAlternates(`/u/${user}/${slug}`),
    description: `A component by @${user} on UICapsule.`,
    title: `${slug} by @${user}`,
  } satisfies Metadata;
};

const Component = async ({ params }: ComponentPageProps) => {
  const parsed = await parseParams(params);
  const component = parsed && (await publicComponent(parsed.handle, parsed.slug));

  if (!component) {
    notFound();
  }

  return (
    <>
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl leading-snug lg:text-4xl">{component.name}</h1>
        <p className="text-muted-foreground text-sm">
          by{" "}
          <Link className="hover:text-foreground underline" href={`/u/${component.handle}`}>
            @{component.handle}
          </Link>
        </p>
        {component.description === "" ? null : <p className="max-w-2xl">{component.description}</p>}
        {component.tags.length === 0 ? null : (
          <ul className="flex flex-wrap gap-1.5">
            {component.tags.map((tag) => (
              <li key={tag}>
                <Badge variant="outline">{tag}</Badge>
              </li>
            ))}
          </ul>
        )}
      </header>
      <div className="bg-background aspect-video w-full overflow-hidden rounded-lg border">
        <MediaReveal
          className="size-full"
          iframe={{
            src: componentPreviewFrameSrc(component.handle, component.slug),
            title: component.name,
            type: "local",
          }}
        />
      </div>
      {component.references.length === 0 ? null : (
        <section className="flex flex-col gap-3">
          <h2 className="font-medium">Built from</h2>
          <ul className="flex flex-col gap-1 text-sm">
            {component.references.map((reference) => (
              <li key={reference.id}>
                <Link
                  className="text-muted-foreground hover:text-foreground underline"
                  href={`/ui/${referenceSlug(reference.id)}`}
                >
                  {reference.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {component.source.length === 0 ? null : (
        <section className="flex flex-col gap-3">
          <h2 className="font-medium">Source</h2>
          <ul className="flex flex-col gap-1 font-mono text-sm">
            {component.source.map((file) => (
              <li key={file.key}>
                <a
                  className="text-muted-foreground hover:text-foreground underline"
                  href={assetUrl(file.key)}
                  rel="noreferrer"
                  target="_blank"
                >
                  {file.path}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
};

const ComponentLoader = () => (
  <>
    <WireframeLoader className="h-24 w-full max-w-2xl" />
    <WireframeLoader className="aspect-video w-full" />
  </>
);

const Page = ({ params }: ComponentPageProps) => (
  <main className="mx-auto flex min-h-[calc(100dvh-(--spacing(16)))] w-full max-w-5xl flex-col gap-8 p-6 sm:p-8 lg:p-20">
    <Suspense fallback={<ComponentLoader />}>
      <Component params={params} />
    </Suspense>
  </main>
);

export default Page;
