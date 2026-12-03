"use client";

import type { ReactNode } from "react";
import type { OwnComponent } from "@repo/contract/component/component-contract";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";

import { authClient } from "#/lib/auth-client.ts";
import { orpc } from "#/orpc/react.tsx";

const Empty = ({ children }: { children: ReactNode }) => (
  <p className="text-muted-foreground rounded-lg border border-dashed p-6 text-sm">{children}</p>
);

const dateFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium" });

const ComponentRow = ({ component }: { component: OwnComponent }) => (
  <li className="flex flex-col gap-1 p-4 text-sm">
    <div className="flex flex-wrap items-center gap-2">
      <span className="font-medium">{component.name}</span>
      <Link className="text-muted-foreground hover:text-foreground" href={`/u/${component.handle}`}>
        @{component.handle}
      </Link>
      <span className="text-muted-foreground rounded border px-1.5 text-xs">
        {component.visibility}
      </span>
      <a
        className="ml-auto underline"
        href={component.previewUrl}
        rel="noreferrer"
        target="_blank"
      >
        Preview
      </a>
    </div>
    {component.description === "" ? null : (
      <p className="text-muted-foreground line-clamp-2">{component.description}</p>
    )}
    <span className="text-muted-foreground text-xs">
      Updated {dateFormat.format(component.updatedAt)}
    </span>
  </li>
);

const AllComponents = () => {
  const components = useQuery(orpc.admin.components.queryOptions());

  if (components.isPending) {
    return <div className="bg-muted h-40 animate-pulse rounded-lg" />;
  }

  if (components.error) {
    return <Empty>{components.error.message}</Empty>;
  }

  return components.data.length === 0 ? (
    <Empty>Nobody has published a component yet.</Empty>
  ) : (
    <section className="flex flex-col gap-4">
      <h2 className="font-medium">All components ({components.data.length})</h2>
      <ul className="divide-y rounded-lg border">
        {components.data.map((component) => (
          <ComponentRow key={`${component.handle}/${component.slug}`} component={component} />
        ))}
      </ul>
    </section>
  );
};

export const AdminView = () => {
  const { data: session, isPending } = authClient.useSession();

  if (isPending) {
    return <div className="bg-muted h-40 animate-pulse rounded-lg" />;
  }

  if (session?.user.role !== "admin") {
    return <Empty>Admins only.</Empty>;
  }

  return <AllComponents />;
};
