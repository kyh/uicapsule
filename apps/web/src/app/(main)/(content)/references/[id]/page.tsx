import { Suspense } from "react";
import { notFound } from "next/navigation";
import { referenceIdSchema } from "@repo/contract/reference/reference-schema";

import { ReferenceWorkspace } from "#/app/(main)/(content)/_components/reference-workspace.tsx";
import { MediaReveal } from "#/components/media-reveal.tsx";

import type { Metadata } from "next";

type Props = Pick<PageProps<"/references/[id]">, "params">;

export const metadata: Metadata = {
  robots: { follow: false, index: false },
  title: "Reference",
};

const Content = async ({ params }: Props) => {
  const { id: raw } = await params;
  const id = referenceIdSchema.safeParse(raw);

  if (!id.success) {
    notFound();
  }

  return <ReferenceWorkspace id={id.data} />;
};

const WorkspaceSkeleton = () => (
  <div className="h-[calc(100dvh-(--spacing(16)))] border-t p-3">
    <MediaReveal className="h-full w-full rounded-lg" />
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
