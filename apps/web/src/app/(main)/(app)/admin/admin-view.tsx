"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import type { QueuedCapture, Submission } from "@repo/contract/admin/admin-contract";
import { Button } from "@repo/ui/components/button";
import { Input } from "@repo/ui/components/input";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Image from "next/image";

import { authClient } from "#/lib/auth-client.ts";
import { orpc } from "#/orpc/react.tsx";

const QUEUE_STATUSES = ["queued", "building", "failed", "built", "declined"] as const;

type QueueStatus = (typeof QUEUE_STATUSES)[number];

const Section = ({
  action,
  children,
  title,
}: {
  action?: ReactNode;
  children: ReactNode;
  title: string;
}) => (
  <section className="flex flex-col gap-4">
    <div className="flex flex-wrap items-center justify-between gap-4">
      <h2 className="font-medium">{title}</h2>
      {action}
    </div>
    {children}
  </section>
);

const Empty = ({ children }: { children: ReactNode }) => (
  <p className="text-muted-foreground rounded-lg border border-dashed p-6 text-sm">{children}</p>
);

const useInvalidate = () => {
  const queryClient = useQueryClient();

  return async () => {
    await queryClient.invalidateQueries({ queryKey: orpc.admin.key() });
  };
};

const QueuedRow = ({ capture }: { capture: QueuedCapture }) => {
  const invalidate = useInvalidate();
  const accept = useMutation(orpc.admin.accept.mutationOptions({ onSettled: invalidate }));
  const decline = useMutation(orpc.admin.decline.mutationOptions({ onSettled: invalidate }));
  const [media] = capture.files;
  const status = capture.build?.status;
  const error = accept.error ?? decline.error;

  return (
    <li className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start">
      <div className="bg-muted aspect-video w-full shrink-0 overflow-hidden rounded-md sm:w-40">
        {media?.contentType.startsWith("video/") === true ? (
          <video className="size-full object-cover" muted playsInline src={media.url} />
        ) : null}
        {media?.contentType.startsWith("image/") === true ? (
          <Image
            alt=""
            className="size-full object-cover"
            height={180}
            src={media.url}
            unoptimized
            width={320}
          />
        ) : null}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
        <span className="font-medium">{capture.name}</span>
        {capture.description === "" ? null : (
          <span className="text-muted-foreground line-clamp-3">{capture.description}</span>
        )}
        {[...(capture.source ? [capture.source.url] : []), ...capture.references].map((url) => (
          <a
            key={url}
            className="text-muted-foreground truncate text-xs underline"
            href={url}
            rel="noreferrer"
            target="_blank"
          >
            {url}
          </a>
        ))}
        {capture.credit ? (
          <span className="text-muted-foreground text-xs">Credit: {capture.credit.name}</span>
        ) : null}
        {capture.build?.status === "failed" ? (
          <span className="text-destructive text-xs">{capture.build.error}</span>
        ) : null}
        {capture.build?.status === "built" && capture.build.pullRequestUrl !== null ? (
          <a
            className="text-xs underline"
            href={capture.build.pullRequestUrl}
            rel="noreferrer"
            target="_blank"
          >
            Pull request
          </a>
        ) : null}
        {error ? <span className="text-destructive text-xs">{error.message}</span> : null}
      </div>
      {status === "queued" || status === "failed" ? (
        <div className="flex gap-2">
          <Button
            size="sm"
            loading={accept.isPending}
            onClick={() => {
              accept.mutate({ id: capture.id });
            }}
          >
            Accept
          </Button>
          <Button
            size="sm"
            variant="ghost"
            loading={decline.isPending}
            onClick={() => {
              decline.mutate({ id: capture.id });
            }}
          >
            Decline
          </Button>
        </div>
      ) : null}
    </li>
  );
};

const PublicQueue = () => {
  const [status, setStatus] = useState<QueueStatus>("queued");
  const queue = useQuery(orpc.admin.queue.queryOptions({ input: { status } }));

  return (
    <Section
      title="Public build queue"
      action={
        <div className="flex flex-wrap gap-1">
          {QUEUE_STATUSES.map((option) => (
            <Button
              key={option}
              size="xs"
              variant={option === status ? "secondary" : "ghost"}
              onClick={() => {
                setStatus(option);
              }}
            >
              {option}
            </Button>
          ))}
        </div>
      }
    >
      {queue.data?.length === 0 ? (
        <Empty>Nothing {status}.</Empty>
      ) : (
        <ul className="divide-y rounded-lg border">
          {queue.data?.map((capture) => (
            <QueuedRow key={capture.id} capture={capture} />
          ))}
        </ul>
      )}
    </Section>
  );
};

const SubmissionRow = ({ submission }: { submission: Submission }) => {
  const invalidate = useInvalidate();
  const review = useMutation(orpc.admin.review.mutationOptions({ onSettled: invalidate }));
  const [cover, setCover] = useState(submission.cover ?? "");
  const [feedback, setFeedback] = useState("");
  const { component } = submission;

  return (
    <li className="flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">{component.name}</span>
        <span className="text-muted-foreground text-sm">@{component.handle}</span>
        <a
          className="ml-auto text-sm underline"
          href={component.previewUrl}
          rel="noreferrer"
          target="_blank"
        >
          Preview
        </a>
      </div>
      {component.description === "" ? null : (
        <p className="text-muted-foreground text-sm">{component.description}</p>
      )}
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          aria-label="Cover key"
          placeholder={
            submission.suggestedCover === null
              ? "Cover key, like components/<user>/<slug>/<build>/cover.mp4"
              : `Blank uses the build's ${submission.suggestedCover.split("/").at(-1) ?? "cover"}`
          }
          value={cover}
          onChange={(event) => {
            setCover(event.currentTarget.value);
          }}
        />
        <Button
          size="sm"
          loading={review.isPending}
          onClick={() => {
            review.mutate({
              componentId: component.id,
              cover: cover === "" ? undefined : cover,
              status: "featured",
            });
          }}
        >
          Feature
        </Button>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          aria-label="Feedback"
          placeholder="Why it isn't featured (the author sees this)"
          value={feedback}
          onChange={(event) => {
            setFeedback(event.currentTarget.value);
          }}
        />
        <Button
          size="sm"
          variant="outline"
          disabled={feedback.trim() === ""}
          loading={review.isPending}
          onClick={() => {
            review.mutate({ componentId: component.id, feedback, status: "rejected" });
          }}
        >
          Reject
        </Button>
      </div>
      {review.error ? (
        <span className="text-destructive text-xs">{review.error.message}</span>
      ) : null}
    </li>
  );
};

const Submissions = () => {
  const submissions = useQuery(
    orpc.admin.submissions.queryOptions({ input: { status: "on_review" } }),
  );

  return (
    <Section title="Gallery submissions">
      {submissions.data?.length === 0 ? (
        <Empty>No submissions waiting.</Empty>
      ) : (
        <ul className="divide-y rounded-lg border">
          {submissions.data?.map((submission) => (
            <SubmissionRow key={submission.component.id} submission={submission} />
          ))}
        </ul>
      )}
    </Section>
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
    <>
      <PublicQueue />
      <Submissions />
    </>
  );
};
