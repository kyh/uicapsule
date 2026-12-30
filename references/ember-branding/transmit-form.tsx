"use client";

import { useState } from "react";
import { Button } from "@base-ui/react/button";
import { Field } from "@base-ui/react/field";
import { Form } from "@base-ui/react/form";
import { cn } from "cn";

const inputClass =
  "w-full rounded-none border-0 border-b border-(--kiln-line) bg-transparent py-1.5 text-base text-(--kiln-bright) outline-0 transition-colors duration-200 placeholder:text-(--kiln-meta) hover:border-(--kiln-meta) focus:border-(--kiln-main) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--kiln-main) data-invalid:border-(--kiln-halo) lg:text-[11px]";

const labelClass = "text-[10px] tracking-[0.1em] text-(--kiln-meta) uppercase";
const errorClass = "text-[10px] leading-snug text-(--kiln-halo)";

export const actionClass =
  "flex h-11 w-full cursor-pointer items-center justify-between border border-(--kiln-line) px-3 text-[10px] tracking-[0.12em] text-(--kiln-main) uppercase outline-0 transition-[background-color,border-color,color,scale] duration-200 hover:border-(--kiln-main) hover:bg-white/[0.03] hover:text-(--kiln-bright) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--kiln-main) active:scale-[0.98] lg:h-9";

interface TransmitFormProps {
  /** Runs when a valid brief is submitted. Nothing leaves the page. */
  onTransmit: () => void;
  reference: string;
}

export const TransmitForm = ({ onTransmit, reference }: TransmitFormProps) => {
  const [sentTo, setSentTo] = useState<string | null>(null);

  if (sentTo !== null) {
    return (
      <output className="block space-y-4">
        <p className="font-(family-name:--kiln-display) text-xl leading-tight text-(--kiln-bright) italic">
          Read, then burned.
        </p>
        <p className="text-[11px] leading-relaxed tracking-wider break-words text-(--kiln-main)">
          {`We keep no copies. Your brief is ${reference}; an answer reaches ${sentTo} within two days.`}
        </p>
        <Button
          className={actionClass}
          onClick={() => {
            setSentTo(null);
          }}
        >
          Write another
        </Button>
      </output>
    );
  }

  return (
    <Form
      className="space-y-4"
      onFormSubmit={(values: { email: string }) => {
        setSentTo(values.email);
        onTransmit();
      }}
    >
      <Field.Root className="flex flex-col gap-1.5" name="client">
        <Field.Label className={labelClass}>Client</Field.Label>
        <Field.Control
          autoComplete="organization"
          className={inputClass}
          placeholder="Who is it for"
          required
        />
        <Field.Error className={errorClass} match="valueMissing">
          Name the client.
        </Field.Error>
      </Field.Root>
      <Field.Root className="flex flex-col gap-1.5" name="email">
        <Field.Label className={labelClass}>Email</Field.Label>
        <Field.Control
          autoComplete="email"
          className={inputClass}
          placeholder="you@studio.com"
          required
          type="email"
        />
        <Field.Error className={errorClass} match="valueMissing">
          Add an email so we can answer.
        </Field.Error>
        <Field.Error className={errorClass} match="typeMismatch">
          That email looks incomplete.
        </Field.Error>
      </Field.Root>
      <Field.Root className="flex flex-col gap-1.5" name="meaning">
        <Field.Label className={labelClass}>What must it mean?</Field.Label>
        <Field.Control
          className={cn(inputClass, "h-20 resize-none leading-relaxed")}
          placeholder="One sentence is plenty"
          render={<textarea />}
          required
        />
        <Field.Error className={errorClass} match="valueMissing">
          One sentence is enough.
        </Field.Error>
      </Field.Root>
      <Button className={actionClass} type="submit">
        Transmit
        <span aria-hidden="true">→</span>
      </Button>
    </Form>
  );
};
