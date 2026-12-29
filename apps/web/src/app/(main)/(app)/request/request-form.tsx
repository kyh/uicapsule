"use client";

import { useEffect, useRef, useState } from "react";
import type { DragEvent } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  REFERENCE_MAX_FILE_BYTES,
  REFERENCE_MAX_FILES,
  referenceExtension,
  referenceFileKind,
  splitTags,
} from "@repo/contract/reference/reference-schema";
import type { SavedReference } from "@repo/contract/reference/reference-contract";
import { saveReference } from "@repo/contract/reference/save-reference";
import { ButtonPrimitive } from "@repo/ui/components/button";
import { cn } from "cn";
import { UploadIcon, XIcon } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useForm } from "react-hook-form";

import { authClient } from "#/lib/auth-client.ts";
import { client } from "#/orpc/react.tsx";

import { AttachmentMedia } from "./attachment-media.tsx";
import { ATTACHMENT_ACCEPT, ATTACHMENT_MAX_MB, filesToSave } from "./attachments.ts";
import type { Attachment } from "./attachments.ts";
import { Receipt } from "./receipt.tsx";
import type { Filed } from "./receipt.tsx";
import { getRandomReceiptArt } from "./receipt-art.tsx";
import { RequestFields } from "./request-fields.tsx";
import { requestFormSchema, splitLines } from "./request-form-schema.ts";
import { useLinkPreview } from "./use-link-preview.ts";

const formatToday = () =>
  new Date().toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

const receiptName = (saved: SavedReference, typed: string) => {
  if (typed !== "") {
    return typed;
  }

  return saved.savedTo === "account" && saved.reference.status === "ready"
    ? saved.reference.name
    : "Named for you";
};

export const RequestForm = ({ className }: { className?: string }) => {
  const reducedMotion = useReducedMotion();
  const [filed, setFiled] = useState<Filed | null>(null);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewUrls = useRef(new Set<string>());
  const { data: session } = authClient.useSession();
  const filesRequest = session === null || session === undefined;

  const form = useForm({
    defaultValues: {
      author: { name: "", url: "" },
      credit: { name: "", url: "" },
      description: "",
      name: "",
      links: "",
      tags: "",
      website: "",
    },
    resolver: zodResolver(requestFormSchema),
  });

  const {
    register,
    formState: { errors, isSubmitting },
  } = form;

  const link = useLinkPreview(
    () => form.getValues("links"),
    (key) => form.getValues(key),
    (key, value) => {
      form.setValue(key, value, { shouldValidate: true });
    },
    !filesRequest,
  );

  useEffect(() => {
    const urls = previewUrls.current;

    return () => {
      for (const url of urls) {
        URL.revokeObjectURL(url);
      }
    };
  }, []);

  const addFiles = (files: FileList | File[]) => {
    const room = REFERENCE_MAX_FILES - attachments.length;

    const added = [...files].slice(0, Math.max(room, 0)).flatMap((file) => {
      const kind = referenceFileKind(file.type);
      const extension = referenceExtension(file.type);

      if (kind === undefined || extension === undefined) {
        return [];
      }

      const id = crypto.randomUUID();
      const previewUrl = URL.createObjectURL(file);
      previewUrls.current.add(previewUrl);

      return [
        {
          error: file.size > REFERENCE_MAX_FILE_BYTES ? `Over ${ATTACHMENT_MAX_MB} MB` : undefined,
          file,
          id,
          kind,
          name: file.name,
          previewUrl,
          storedName: `capture-${id.slice(0, 8)}${extension}`,
        } satisfies Attachment,
      ];
    });

    setAttachments((current) => [...current, ...added]);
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

  const featured = attachments.findLast((a) => a.error === undefined) ?? attachments.at(-1);

  const handleSubmit = form.handleSubmit(async (values) => {
    try {
      const kept = attachments.filter((a) => a.error === undefined);
      const links = splitLines(values.links);
      const files = await filesToSave(kept);

      const { id, saved } = await saveReference(
        {
          author: values.author,
          credit: filesRequest ? values.credit : undefined,
          description: values.description,
          files,
          name: values.name,
          links,
          tags: filesRequest ? [] : splitTags(values.tags),
          website: values.website,
        },
        { client },
      );

      setFiled({
        art: getRandomReceiptArt(),
        attachments: kept.length,
        filedAt: formatToday(),
        id,
        links: links.length,
        name: receiptName(saved, values.name),
        saved:
          saved.savedTo === "account"
            ? { to: "account" }
            : { issueUrl: saved.issueUrl, to: "github" },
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
            <ButtonPrimitive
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
            </ButtonPrimitive>
            <input
              ref={fileInputRef}
              type="file"
              accept={ATTACHMENT_ACCEPT}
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
                      "group/thumb relative size-14 overflow-hidden rounded-lg border",
                      attachment.error !== undefined && "border-destructive opacity-60",
                    )}
                    title={attachment.error ?? attachment.name}
                  >
                    <AttachmentMedia attachment={attachment} />
                    <ButtonPrimitive
                      aria-label={`Remove ${attachment.name}`}
                      onClick={() => {
                        removeAttachment(attachment.id);
                      }}
                      className="bg-background/80 text-foreground absolute top-0.5 right-0.5 rounded-full p-0.5 opacity-0 transition group-hover/thumb:opacity-100 focus-visible:opacity-100"
                    >
                      <XIcon className="size-3" aria-hidden />
                    </ButtonPrimitive>
                  </li>
                ))}
              </ul>
            )}
            {attachments.some((a) => a.error !== undefined) && (
              <p className="text-destructive text-xs">
                {attachments.find((a) => a.error !== undefined)?.error}
              </p>
            )}
          </div>

          <RequestFields
            register={register}
            errors={errors}
            isSubmitting={isSubmitting}
            filesRequest={filesRequest}
            linkHint={link.hint}
            onLinksBlur={() => {
              void link.read();
            }}
          />
        </motion.form>
      )}
    </AnimatePresence>
  );
};
