import { Suspense } from "react";
import type { Metadata } from "next";
import { headers } from "next/headers";

import { WireframeLoader } from "#/components/wireframe-loader.tsx";
import { sharedLink, shareSavesAtOnce } from "#/lib/share-target.ts";

import { ShareView } from "./share-view.tsx";

export const metadata: Metadata = {
  robots: { follow: false, index: false },
  title: "Share",
};

const ShareFromRequest = async ({ searchParams }: Pick<PageProps<"/share">, "searchParams">) => {
  const [query, requestHeaders] = await Promise.all([searchParams, headers()]);

  return (
    <ShareView
      link={sharedLink(query)}
      saveAtOnce={shareSavesAtOnce(requestHeaders.get("sec-fetch-site"))}
    />
  );
};

const Page = ({ searchParams }: PageProps<"/share">) => (
  <main className="mx-auto flex min-h-[calc(100dvh-(--spacing(16)))] w-full max-w-5xl flex-col gap-8 p-6 sm:p-8 lg:gap-12 lg:p-20">
    <h1 className="rule-t rule-b py-4 text-3xl leading-snug tracking-tight lg:text-4xl">
      Share to UICapsule
    </h1>
    <Suspense fallback={<WireframeLoader className="h-48 w-full max-w-xl" />}>
      <ShareFromRequest searchParams={searchParams} />
    </Suspense>
  </main>
);

export default Page;
