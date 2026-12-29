"use client";

import type { ReactElement } from "react";
import type { OwnComponent } from "@repo/contract/component/component-contract";
import type { RequestIssue } from "@repo/contract/reference/reference-contract";
import { Badge } from "@repo/ui/components/badge";
import { Button } from "@repo/ui/components/button";
import { Empty, EmptyDescription } from "@repo/ui/components/empty";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";

import { WireframeLoader } from "#/components/wireframe-loader.tsx";
import { orpc } from "#/orpc/react.tsx";

const Message = ({ children }: { children: string }) => (
  <Empty className="border">
    <EmptyDescription>{children}</EmptyDescription>
  </Empty>
);

const dateFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium" });

const ComponentRow = ({ component }: { component: OwnComponent }) => (
  <li className="flex flex-col gap-1 p-4 text-sm">
    <div className="flex flex-wrap items-center gap-2">
      <span className="font-semibold">{component.name}</span>
      <Link className="text-muted-foreground hover:text-foreground" href={`/u/${component.handle}`}>
        @{component.handle}
      </Link>
      <Badge variant="outline">{component.visibility}</Badge>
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
      <span className="font-semibold">{request.name}</span>
      <Badge variant={statusBadge[request.status].variant}>
        {statusBadge[request.status].label}
      </Badge>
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

const RequestList = ({ requests }: { requests: RequestIssue[] }) =>
  requests.length === 0 ? (
    <Message>No open requests here.</Message>
  ) : (
    <ul className="divide-y bg-card rounded-xl border">
      {requests.map((request) => (
        <RequestRow key={request.number} request={request} />
      ))}
    </ul>
  );

const OpenRequests = ({ requests }: { requests: RequestIssue[] }) => (
  <section className="flex flex-col gap-4">
    <h2 className="font-semibold">Open requests ({requests.length})</h2>
    <RequestList requests={requests} />
  </section>
);

const AllComponents = ({ components }: { components: OwnComponent[] }) =>
  components.length === 0 ? (
    <Message>Nobody has published a component yet.</Message>
  ) : (
    <section className="flex flex-col gap-4">
      <h2 className="font-semibold">All components ({components.length})</h2>
      <ul className="divide-y bg-card rounded-xl border">
        {components.map((component) => (
          <ComponentRow key={`${component.handle}/${component.slug}`} component={component} />
        ))}
      </ul>
    </section>
  );

const Loaded = <T,>({
  children,
  data,
  error,
}: {
  children: (data: T) => ReactElement;
  data: T | undefined;
  error: Error | null;
}) => {
  if (error) {
    return <Message>{error.message}</Message>;
  }

  return data === undefined ? <WireframeLoader className="h-40" /> : children(data);
};

/** The admin's dashboard, starting from what the server read; a list it couldn't read loads here. */
export const AdminView = ({
  initialComponents,
  initialRequests,
}: {
  initialComponents: OwnComponent[] | undefined;
  initialRequests: RequestIssue[] | undefined;
}) => {
  const requests = useQuery(orpc.admin.requests.queryOptions({ initialData: initialRequests }));

  const components = useQuery(
    orpc.admin.components.queryOptions({ initialData: initialComponents }),
  );

  return (
    <div className="flex flex-col gap-12">
      <Loaded data={requests.data} error={requests.error}>
        {(data) => <OpenRequests requests={data} />}
      </Loaded>
      <Loaded data={components.data} error={components.error}>
        {(data) => <AllComponents components={data} />}
      </Loaded>
    </div>
  );
};

export const AdminsOnly = () => <Message>Admins only.</Message>;
