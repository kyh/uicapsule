"use client";

import type { ReactNode } from "react";
import type { OwnComponent } from "@repo/contract/component/component-contract";
import type { IssueFiler, RequestIssue } from "@repo/contract/idea/idea-contract";
import { Badge } from "@repo/ui/components/badge";
import { Button } from "@repo/ui/components/button";
import { Tabs, TabsContent, TabsIndicator, TabsList, TabsTrigger } from "@repo/ui/components/tabs";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
      <a className="ml-auto underline" href={component.previewUrl} rel="noreferrer" target="_blank">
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

const statusBadge = {
  building: { label: "Building", variant: "default" },
  ready: { label: "Ready", variant: "secondary" },
  requested: { label: "Requested", variant: "outline" },
} as const satisfies Record<RequestIssue["status"], { label: string; variant: string }>;

const pageHost = (url: string) => URL.parse(url)?.host ?? url;

const RequestActions = ({ request }: { request: RequestIssue }) => {
  const queryClient = useQueryClient();

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: orpc.admin.requests.key() });
  };

  const markReady = useMutation(orpc.admin.markReady.mutationOptions({ onSettled: refresh }));
  const archive = useMutation(orpc.admin.archive.mutationOptions({ onSettled: refresh }));
  const error = markReady.error ?? archive.error;
  const busy = markReady.isPending || archive.isPending;

  return (
    <>
      {error ? <span className="text-destructive text-xs">{error.message}</span> : null}
      {request.status === "requested" ? (
        <Button
          size="xs"
          variant="outline"
          disabled={busy}
          loading={markReady.isPending}
          onClick={() => {
            markReady.mutate({ number: request.number });
          }}
        >
          Mark ready
        </Button>
      ) : null}
      {request.status === "building" ? null : (
        <Button
          size="xs"
          variant="ghost"
          disabled={busy}
          loading={archive.isPending}
          onClick={() => {
            archive.mutate({ number: request.number });
          }}
        >
          Archive
        </Button>
      )}
    </>
  );
};

const RequestRow = ({ request }: { request: RequestIssue }) => (
  <li className="flex flex-col gap-1 p-4 text-sm">
    <div className="flex flex-wrap items-center gap-2">
      <span className="font-medium">{request.name}</span>
      <Badge variant={statusBadge[request.status].variant}>
        {statusBadge[request.status].label}
      </Badge>
      <Badge variant="ghost">{request.filedBy}</Badge>
      <span className="ml-auto flex items-center gap-3">
        <RequestActions request={request} />
        <a className="underline" href={request.issueUrl} rel="noreferrer" target="_blank">
          #{request.number}
        </a>
      </span>
    </div>
    {request.description === "" ? null : (
      <p className="text-muted-foreground line-clamp-2">{request.description}</p>
    )}
    <span className="text-muted-foreground flex gap-3 text-xs">
      <span>Filed {dateFormat.format(request.createdAt)}</span>
      {request.pageUrl === null ? null : (
        <a
          className="hover:text-foreground"
          href={request.pageUrl}
          rel="noreferrer"
          target="_blank"
        >
          {pageHost(request.pageUrl)}
        </a>
      )}
    </span>
  </li>
);

const requestFilters = [
  { label: "All", value: "all" },
  { label: "Admin", value: "admin" },
  { label: "Visitor", value: "visitor" },
] as const satisfies readonly { label: string; value: IssueFiler | "all" }[];

const RequestList = ({ requests }: { requests: RequestIssue[] }) =>
  requests.length === 0 ? (
    <Empty>No open requests here.</Empty>
  ) : (
    <ul className="divide-y rounded-lg border">
      {requests.map((request) => (
        <RequestRow key={request.number} request={request} />
      ))}
    </ul>
  );

const OpenRequests = () => {
  const requests = useQuery(orpc.admin.requests.queryOptions());

  if (requests.isPending) {
    return <div className="bg-muted h-40 animate-pulse rounded-lg" />;
  }

  if (requests.error) {
    return <Empty>{requests.error.message}</Empty>;
  }

  return (
    <Tabs defaultValue="all" render={<section />} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-4">
        <h2 className="font-medium">Open requests ({requests.data.length})</h2>
        <TabsList aria-label="Filed by" className="ml-auto">
          <TabsIndicator />
          {requestFilters.map((filter) => (
            <TabsTrigger key={filter.value} value={filter.value}>
              {filter.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      {requestFilters.map((filter) => (
        <TabsContent key={filter.value} value={filter.value}>
          <RequestList
            requests={
              filter.value === "all"
                ? requests.data
                : requests.data.filter((request) => request.filedBy === filter.value)
            }
          />
        </TabsContent>
      ))}
    </Tabs>
  );
};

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

  return (
    <div className="flex flex-col gap-12">
      <OpenRequests />
      <AllComponents />
    </div>
  );
};
