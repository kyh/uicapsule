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
import { cn } from "cn";
import type { FieldErrors, UseFormRegister } from "react-hook-form";

import type { RequestFormValues } from "./request-form-schema.ts";

const linksHelp = (filesRequest: boolean) =>
  filesRequest
    ? "One link per line. Optional if you attached a recording."
    : "One link per line. Paste a post with nothing attached and its image or video, and who made it, come with it.";

interface RequestFieldsProps {
  register: UseFormRegister<RequestFormValues>;
  errors: FieldErrors<RequestFormValues>;
  isSubmitting: boolean;
  filesRequest: boolean;
  linkHint: string | null;
  onLinksBlur: () => void;
}

const AuthorAndTags = ({
  register,
  errors,
  filesRequest,
}: Pick<RequestFieldsProps, "errors" | "filesRequest" | "register">) => (
  <>
    <div className="grid grid-cols-2 gap-3">
      <Field>
        <FieldLabel htmlFor="request-author-name">Made by</FieldLabel>
        <Input
          id="request-author-name"
          placeholder="Optional"
          autoComplete="off"
          aria-invalid={errors.author?.name ? true : undefined}
          {...register("author.name")}
        />
        <FieldError errors={errors.author?.name ? [errors.author.name] : undefined} />
      </Field>
      <Field>
        <FieldLabel htmlFor="request-author-url">Their link</FieldLabel>
        <Input
          id="request-author-url"
          placeholder="https://x.com/them"
          autoComplete="off"
          inputMode="url"
          aria-invalid={errors.author?.url ? true : undefined}
          {...register("author.url")}
        />
        <FieldError errors={errors.author?.url ? [errors.author.url] : undefined} />
      </Field>
    </div>
    <Field className={cn(filesRequest && "hidden")}>
      <FieldLabel htmlFor="request-tags">Tags</FieldLabel>
      <Input
        id="request-tags"
        placeholder="hover, onboarding, picker"
        autoComplete="off"
        aria-invalid={errors.tags ? true : undefined}
        {...register("tags")}
      />
      <FieldDescription className="text-xs">
        Comma separated. Left blank, they&apos;re picked from what you save. Your agent can search
        your references by tag.
      </FieldDescription>
      <FieldError errors={errors.tags ? [errors.tags] : undefined} />
    </Field>
  </>
);

const CreditFields = ({
  register,
  errors,
  filesRequest,
}: Pick<RequestFieldsProps, "errors" | "filesRequest" | "register">) => (
  <div className={cn("grid grid-cols-2 gap-3", !filesRequest && "hidden")}>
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
);

export const RequestFields = ({
  register,
  errors,
  isSubmitting,
  filesRequest,
  linkHint,
  onLinksBlur,
}: RequestFieldsProps) => (
  <FieldGroup className="gap-5">
    <Field>
      <FieldLabel htmlFor="request-name">Name</FieldLabel>
      <Input
        id="request-name"
        placeholder={filesRequest ? "Shutter button" : "Optional. Named from what you save"}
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
      <FieldDescription className={cn("text-xs", !filesRequest && "hidden")}>
        The best entries import an interaction from outside the web and read from motion alone. A
        nicer dropdown won&apos;t make it.
      </FieldDescription>
      <FieldError errors={errors.description ? [errors.description] : undefined} />
    </Field>
    <Field>
      <FieldLabel htmlFor="request-links">Where you saw it</FieldLabel>
      <Textarea
        id="request-links"
        rows={2}
        placeholder={"https://x.com/…/status/…\nhttps://youtu.be/…"}
        aria-invalid={errors.links ? true : undefined}
        {...register("links", { onBlur: onLinksBlur })}
      />
      <FieldDescription className="text-xs">{linkHint ?? linksHelp(filesRequest)}</FieldDescription>
      <FieldError errors={errors.links ? [errors.links] : undefined} />
    </Field>
    <AuthorAndTags register={register} errors={errors} filesRequest={filesRequest} />
    <CreditFields register={register} errors={errors} filesRequest={filesRequest} />
    <Input
      type="text"
      tabIndex={-1}
      autoComplete="off"
      aria-hidden
      className="hidden"
      {...register("website")}
    />
    <FieldError errors={errors.root ? [errors.root] : undefined} />
    <Button type="submit" loading={isSubmitting} className="self-start rounded-full">
      {filesRequest ? "File request" : "Save to your references"}
    </Button>
  </FieldGroup>
);
