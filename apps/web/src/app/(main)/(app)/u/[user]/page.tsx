import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { handleSchema } from "@repo/contract/component/component-schema";
import { publicComponents } from "@repo/service/component/component-showcase";
import { Badge } from "@repo/ui/components/badge";

import { canonicalAlternates } from "#/lib/agent/page-metadata.ts";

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

const Components = async ({ params }: ProfileProps) => {
  const { user } = await params;
  const handle = handleSchema.safeParse(user);

  if (!handle.success) {
    notFound();
  }

  const components = await publicComponents(handle.data);

  return (
    <>
      <h1 className="text-3xl leading-snug lg:text-4xl">@{handle.data}</h1>
      {components.length === 0 ? (
        <p className="text-muted-foreground">Nothing public yet.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {components.map((component) => (
            <li key={component.slug} className="bg-background overflow-hidden rounded-lg border">
              <Link
                href={component.path}
                className="hover:bg-muted/50 flex h-full flex-col gap-2 p-5 transition-colors"
              >
                <span className="flex items-center justify-between gap-3">
                  <span className="font-medium">{component.name}</span>
                  {component.featured ? <Badge variant="secondary">Featured</Badge> : null}
                </span>
                {component.description === "" ? null : (
                  <span className="text-muted-foreground line-clamp-2 text-sm">
                    {component.description}
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
};

const Page = ({ params }: ProfileProps) => (
  <main className="mx-auto flex w-full max-w-5xl flex-col gap-8 p-6 sm:p-8 lg:p-20">
    <Suspense fallback={<div className="bg-muted h-10 w-48 animate-pulse rounded-md" />}>
      <Components params={params} />
    </Suspense>
  </main>
);

export default Page;
