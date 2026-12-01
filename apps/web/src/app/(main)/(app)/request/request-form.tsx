"use client";

import { useEffect, useRef, useState } from "react";
import type { DragEvent } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@repo/ui/components/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@repo/ui/components/field";
import { Input } from "@repo/ui/components/input";
import { Textarea } from "@repo/ui/components/textarea";
import { componentRequestSchema, MAX_REFERENCE_LINKS } from "@repo/contract/request/request-schema";
import {
  ATTACHMENT_MAX_BYTES,
  ATTACHMENT_MAX_COUNT,
  ATTACHMENT_TYPES,
} from "@repo/contract/request/attachment-schema";
import { useMutation } from "@tanstack/react-query";
import { cn } from "cn";
import { UploadIcon, XIcon } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Image from "next/image";
import { useForm } from "react-hook-form";
import type { FieldErrors, UseFormRegister } from "react-hook-form";
import { z } from "zod";

import { orpc } from "#/orpc/react.tsx";

import { Receipt } from "./receipt.tsx";
import type { Filed } from "./receipt.tsx";
import { getRandomReceiptArt } from "./receipt-art.tsx";

const splitLines = (value: string) =>
  value
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter(Boolean);

const formatToday = () =>
  new Date().toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

const formSchema = componentRequestSchema.omit({ attachments: true, references: true }).extend({
  references: z
    .string()
    .refine((value) => splitLines(value).length <= MAX_REFERENCE_LINKS, {
      message: `At most ${MAX_REFERENCE_LINKS} links`,
    })
    .refine((value) => splitLines(value).every((line) => z.url().safeParse(line).success), {
      message: "One full URL per line",
    }),
});

type FormValues = z.infer<typeof formSchema>;

interface Attachment {
  id: string;
  name: string;
  kind: "image" | "video";
  previewUrl: string;
  status: "uploading" | "done" | "error";
  url?: string;
  error?: string;
}

const isAttachmentType = (type: string): type is keyof typeof ATTACHMENT_TYPES =>
  type in ATTACHMENT_TYPES;

const ACCEPT = Object.keys(ATTACHMENT_TYPES).join(",");
const MAX_MB = Math.round(ATTACHMENT_MAX_BYTES / 1024 / 1024);

const uploadResponseSchema = z.object({
  message: z.string().optional(),
  url: z.string().optional(),
});

const uploadFile = async (file: File) => {
  const body = new FormData();
  body.set("file", file);
  const res = await fetch("/api/request/attachments", { body, method: "POST" });
  const parsed = uploadResponseSchema.safeParse(await res.json().catch(() => ({})));

  if (!res.ok || !parsed.success || parsed.data.url === undefined || parsed.data.url === "") {
    throw new Error(
      parsed.success && parsed.data.message !== undefined && parsed.data.message !== ""
        ? parsed.data.message
        : "Upload failed",
    );
  }

  return parsed.data.url;
};

const AttachmentMedia = ({
  attachment,
  autoPlay = false,
}: {
  attachment: Attachment;
  autoPlay?: boolean;
}) => {
  if (attachment.kind === "video") {
    return (
      <video
        src={attachment.previewUrl}
        className="size-full object-cover"
        autoPlay={autoPlay}
        muted
        loop={autoPlay}
        playsInline={autoPlay}
      />
    );
  }

  return (
    <Image
      src={attachment.previewUrl}
      alt=""
      width={480}
      height={480}
      unoptimized
      className="size-full object-cover"
    />
  );
};

interface RequestFieldsProps {
  register: UseFormRegister<FormValues>;
  errors: FieldErrors<FormValues>;
  isSubmitting: boolean;
  uploading: boolean;
}

const RequestFields = ({ register, errors, isSubmitting, uploading }: RequestFieldsProps) => (
  <FieldGroup className="gap-5">
    <Field>
      <FieldLabel htmlFor="request-name">Name</FieldLabel>
      <Input
        id="request-name"
        placeholder="Shutter button"
        autoComplete="off"
        aria-invalid={errors.name ? true : undefined}
        {...register("name")}
      />
      <FieldError errors={errors.name ? [errors.name] : undefined} />
    </Field>
    <Field>
      <FieldLabel htmlFor="request-description">What it does</FieldLabel>
      <Textarea
        id="request-description"
        rows={5}
        placeholder="The motion and the states. What happens on press, on release, at rest?"
        aria-invalid={errors.description ? true : undefined}
        {...register("description")}
      />
      <FieldDescription className="text-muted-foreground/70 text-xs">
        The best entries import an interaction from outside the web and read from motion alone. A
        nicer dropdown won&apos;t make it.
      </FieldDescription>
      <FieldError errors={errors.description ? [errors.description] : undefined} />
    </Field>
    <Field>
      <FieldLabel htmlFor="request-references">Where you saw it</FieldLabel>
      <Textarea
        id="request-references"
        rows={2}
        placeholder={"https://x.com/…/status/…\nhttps://youtu.be/…"}
        aria-invalid={errors.references ? true : undefined}
        {...register("references")}
      />
      <FieldDescription className="text-muted-foreground/70 text-xs">
        One link per line. Optional if you attached a recording.
      </FieldDescription>
      <FieldError errors={errors.references ? [errors.references] : undefined} />
    </Field>
    <div className="grid grid-cols-2 gap-3">
      <Field>
        <FieldLabel htmlFor="request-credit-name">Your name</FieldLabel>
        <Input
          id="request-credit-name"
          placeholder="Optional"
          autoComplete="name"
          aria-invalid={errors.credit?.name ? true : undefined}
          {...register("credit.name")}
        />
        <FieldError errors={errors.credit?.name ? [errors.credit.name] : undefined} />
      </Field>
      <Field>
        <FieldLabel htmlFor="request-credit-url">Your link</FieldLabel>
        <Input
          id="request-credit-url"
          placeholder="https://github.com/you"
          autoComplete="url"
          inputMode="url"
          aria-invalid={errors.credit?.url ? true : undefined}
          {...register("credit.url")}
        />
        <FieldError errors={errors.credit?.url ? [errors.credit.url] : undefined} />
      </Field>
    </div>
    <Input
      type="text"
      tabIndex={-1}
      autoComplete="off"
      aria-hidden
      className="hidden"
      {...register("website")}
    />
    <FieldError errors={errors.root ? [errors.root] : undefined} />
    <Button
      type="submit"
      loading={isSubmitting}
      disabled={uploading}
      className="self-start rounded-full"
    >
      {uploading ? "Uploading…" : "File request"}
    </Button>
  </FieldGroup>
);

export const RequestForm = ({ className }: { className?: string }) => {
  const reducedMotion = useReducedMotion();
  const [filed, setFiled] = useState<Filed | null>(null);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewUrls = useRef(new Set<string>());
  const create = useMutation(orpc.request.create.mutationOptions());

  const form = useForm({
    defaultValues: {
      credit: { name: "", url: "" },
      description: "",
      name: "",
      references: "",
      website: "",
    },
    resolver: zodResolver(formSchema),
  });

  const {
    register,
    formState: { errors, isSubmitting },
  } = form;

  useEffect(() => {
    const urls = previewUrls.current;

    return () => {
      for (const url of urls) {
        URL.revokeObjectURL(url);
      }
    };
  }, []);

  const addFiles = (files: FileList | File[]) => {
    const room = ATTACHMENT_MAX_COUNT - attachments.length;

    for (const file of [...files].slice(0, Math.max(room, 0))) {
      if (!isAttachmentType(file.type)) {
        continue;
      }

      const id = crypto.randomUUID();
      const previewUrl = URL.createObjectURL(file);
      previewUrls.current.add(previewUrl);

      const next: Attachment = {
        error: file.size > ATTACHMENT_MAX_BYTES ? `Over ${MAX_MB} MB` : undefined,
        id,
        kind: ATTACHMENT_TYPES[file.type],
        name: file.name,
        previewUrl,
        status: file.size > ATTACHMENT_MAX_BYTES ? "error" : "uploading",
      };

      setAttachments((current) => [...current, next]);

      if (next.status === "error") {
        continue;
      }

      void (async () => {
        try {
          const url = await uploadFile(file);
          setAttachments((current) =>
            current.map((a) => (a.id === id ? { ...a, status: "done", url } : a)),
          );
        } catch (error) {
          const message = error instanceof Error ? error.message : "Upload failed";
          setAttachments((current) =>
            current.map((a) => (a.id === id ? { ...a, error: message, status: "error" } : a)),
          );
        }
      })();
    }
  };

  const removeAttachment = (id: string) => {
    const removed = attachments.find((a) => a.id === id);

    if (removed) {
      URL.revokeObjectURL(removed.previewUrl);
      previewUrls.current.delete(removed.previewUrl);
    }

    setAttachments((current) => current.filter((a) => a.id !== id));
  };

  const handleDrop = (event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    setDragging(false);
    addFiles(event.dataTransfer.files);
  };

  const uploading = attachments.some((a) => a.status === "uploading");
  const featured = attachments.findLast((a) => a.status !== "error") ?? attachments.at(-1);

  const handleSubmit = form.handleSubmit(async (values) => {
    try {
      const uploaded = attachments.flatMap((a) =>
        a.status === "done" && a.url !== undefined && a.url !== "" ? [a.url] : [],
      );

      const references = splitLines(values.references);
      const result = await create.mutateAsync({ ...values, attachments: uploaded, references });
      setFiled({
        ...result,
        art: getRandomReceiptArt(),
        attachments: uploaded.length,
        filedAt: formatToday(),
        links: references.length,
        name: values.name,
      });
    } catch (error) {
      form.setError("root", {
        message: error instanceof Error ? error.message : "Unable to file the request. Try again.",
      });
    }
  });

  return (
    <AnimatePresence mode="wait" initial={false}>
      {filed ? (
        <Receipt key="filed" filed={filed} />
      ) : (
        <motion.form
          key="form"
          exit={reducedMotion === true ? undefined : { filter: "blur(4px)", opacity: 0, y: -8 }}
          transition={{ duration: 0.2, ease: "easeIn" }}
          className={cn(
            "grid gap-8 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:gap-12",
            className,
          )}
          onSubmit={(e) => {
            void handleSubmit(e);
          }}
        >
          <div className="flex flex-col gap-3 max-lg:order-first lg:sticky lg:top-24 lg:self-start lg:order-last">
            <button
              type="button"
              aria-label="Attach a recording or screenshot"
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(event) => {
                event.preventDefault();
                setDragging(true);
              }}
              onDragLeave={(event) => {
                if (
                  event.relatedTarget instanceof Node &&
                  event.currentTarget.contains(event.relatedTarget)
                ) {
                  return;
                }

                setDragging(false);
              }}
              onDrop={handleDrop}
              className={cn(
                "bg-background group relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-md border border-dashed transition-colors outline-none",
                "focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-3",
                dragging ? "border-primary bg-primary/5" : "hover:border-foreground/40",
                featured && "border-solid",
              )}
            >
              {featured ? (
                <AttachmentMedia attachment={featured} autoPlay />
              ) : (
                <div className="text-muted-foreground flex flex-col items-center gap-2 px-6 text-center">
                  <UploadIcon className="size-4" aria-hidden />
                  <span className="text-sm">Drop a recording or screenshot</span>
                </div>
              )}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept={ACCEPT}
              multiple
              className="sr-only"
              tabIndex={-1}
              onChange={(event) => {
                if (event.target.files) {
                  addFiles(event.target.files);
                }

                event.target.value = "";
              }}
            />
            {attachments.length > 0 && (
              <ul className="flex flex-wrap gap-2">
                {attachments.map((attachment) => (
                  <li
                    key={attachment.id}
                    className={cn(
                      "group/thumb relative size-14 overflow-hidden rounded-md border",
                      attachment.status === "error" && "border-destructive opacity-60",
                    )}
                    title={attachment.error ?? attachment.name}
                  >
                    <AttachmentMedia attachment={attachment} />
                    {attachment.status === "uploading" && (
                      <span className="bg-background/60 absolute inset-0 animate-pulse" />
                    )}
                    <button
                      type="button"
                      aria-label={`Remove ${attachment.name}`}
                      onClick={() => {
                        removeAttachment(attachment.id);
                      }}
                      className="bg-background/80 text-foreground absolute top-0.5 right-0.5 rounded-full p-0.5 opacity-0 transition group-hover/thumb:opacity-100 focus-visible:opacity-100"
                    >
                      <XIcon className="size-3" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {attachments.some((a) => a.status === "error") && (
              <p className="text-destructive text-xs">
                {attachments.find((a) => a.status === "error")?.error}
              </p>
            )}
          </div>

          <RequestFields
            register={register}
            errors={errors}
            isSubmitting={isSubmitting}
            uploading={uploading}
          />
        </motion.form>
      )}
    </AnimatePresence>
  );
};
