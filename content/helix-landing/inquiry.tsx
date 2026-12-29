"use client";

import { useState } from "react";
import { Button } from "@base-ui/react/button";
import { Collapsible } from "@base-ui/react/collapsible";
import { Field } from "@base-ui/react/field";
import { Form } from "@base-ui/react/form";
import { cn } from "cn";

import { RING } from "./landing-view";

const BIG =
  "cursor-pointer border-b-3 border-transparent text-[2.25rem] leading-none uppercase transition-colors duration-200 hover:border-(--helix-ink) @3xl/page:text-[3rem]";

export const Inquiry = ({ label, onSend }: { label: string; onSend: () => void }) => {
  const [sent, setSent] = useState(false);

  return (
    <Collapsible.Root>
      <Collapsible.Trigger className={cn(BIG, RING, "data-panel-open:border-(--helix-ink)")}>
        {label}
      </Collapsible.Trigger>
      <Collapsible.Panel className="h-(--collapsible-panel-height) overflow-hidden transition-[height] duration-400 ease-[cubic-bezier(0.85,0,0.15,1)] data-ending-style:h-0 data-starting-style:h-0 motion-reduce:transition-none">
        {sent ? (
          <output className="block py-8 text-[1.1rem]">
            Received. A counsellor will write back within two days.
          </output>
        ) : (
          <Form
            className="flex max-w-md flex-wrap items-start gap-4 px-1 py-8"
            onSubmit={(event) => {
              event.preventDefault();
              setSent(true);
              onSend();
            }}
          >
            <Field.Root name="email" className="min-w-48 flex-1">
              <Field.Label className="text-[0.8rem] tracking-[0.1em]">Your email</Field.Label>
              <Field.Control
                type="email"
                required
                autoComplete="email"
                className="w-full rounded-none border-0 border-b border-(--helix-ink) bg-transparent py-2 text-base outline-0 focus:border-b-2 focus:pb-[7px]"
              />
              <Field.Error match="valueMissing" className="mt-2 block text-[0.8rem]">
                + Add an email so we can reply
              </Field.Error>
              <Field.Error match="typeMismatch" className="mt-2 block text-[0.8rem]">
                + That email looks incomplete
              </Field.Error>
            </Field.Root>
            <Button
              type="submit"
              className={cn(
                "mt-5 cursor-pointer bg-(--helix-ink) px-5 py-3 text-(--helix-paper) uppercase [text-shadow:none] transition-opacity duration-200 hover:opacity-70",
                RING,
              )}
            >
              Send
            </Button>
          </Form>
        )}
      </Collapsible.Panel>
    </Collapsible.Root>
  );
};
