import { Suspense } from "react";
import type { Metadata } from "next";
import { listAllComponentViews } from "@repo/service/admin/admin-service";
import { listRequestIssues } from "@repo/service/github/github-issue";

import { WireframeLoader } from "#/components/wireframe-loader.tsx";
import { requirePageSession } from "#/lib/page-session.ts";

import { AdminsOnly, AdminView } from "./admin-view.tsx";

export const metadata: Metadata = {
  robots: { follow: false, index: false },
  title: "Admin",
};

const settledValue = <T,>(result: PromiseSettledResult<T>) =>
  result.status === "fulfilled" ? result.value : undefined;

const Dashboard = async () => {
  const { user } = await requirePageSession("/admin");

  if (user.role !== "admin") {
    return <AdminsOnly />;
  }

  const [requests, components] = await Promise.allSettled([
    listRequestIssues(),
    listAllComponentViews(),
  ]);

  return (
    <AdminView
      initialComponents={settledValue(components)}
      initialRequests={settledValue(requests)}
    />
  );
};

const Page = () => (
  <main className="mx-auto flex min-h-[calc(100dvh-(--spacing(16)))] w-full max-w-5xl flex-col gap-10 p-6 sm:p-8 lg:p-20">
    <h1 className="rule-t rule-b py-4 text-3xl leading-snug tracking-tight lg:text-4xl">Admin</h1>
    <Suspense fallback={<WireframeLoader className="flex-1" />}>
      <Dashboard />
    </Suspense>
  </main>
);

export default Page;
