"use client";

import { useState } from "react";
import type { ComponentProps } from "react";
import { Button } from "@base-ui/react/button";
import { Field } from "@base-ui/react/field";
import { Form } from "@base-ui/react/form";
import { cn } from "cn";
import { motion, useReducedMotion } from "motion/react";

import { PixelBloom } from "./pixel-bloom";
import { blooms } from "./sprites";

const control =
  "w-full rounded-none border-0 border-b-2 border-white/40 bg-transparent py-3 text-base text-white outline-0 transition-colors placeholder:text-white/60 hover:border-white focus:border-(--pf-accent) data-invalid:border-(--pf-accent)";

interface OwnProps {
  heading: string;
  note: string;
}

type ContactProps = Omit<ComponentProps<"section">, keyof OwnProps> & OwnProps;

export const Contact = ({ className, heading, note, ...props }: ContactProps) => {
  const [sent, setSent] = useState(0);
  const reduced = useReducedMotion() ?? false;

  return (
    <section
      data-slot="contact"
      aria-labelledby="contact-heading"
      className={cn(
        "grid gap-x-12 gap-y-12 px-6 pt-24 pb-16 @3xl/page:grid-cols-2 @3xl/page:px-12",
        className,
      )}
      {...props}
    >
      <div>
        <h2
          id="contact-heading"
          className="text-[clamp(3.5rem,9cqw,8.5rem)] leading-none tracking-tighter italic [font-family:'Playfair_Display',Georgia,serif]"
        >
          {heading}
        </h2>
        <p className="mt-6 max-w-sm text-sm leading-relaxed">{note}</p>
      </div>
      <Form
        className="flex max-w-xl flex-col gap-6 @3xl/page:justify-self-end @3xl/page:self-end @3xl/page:min-w-100"
        onSubmit={(event) => {
          event.preventDefault();
          event.currentTarget.reset();
          setSent((count) => count + 1);
        }}
      >
        <Field.Root name="email">
          <Field.Label className="text-xs font-bold tracking-widest uppercase">
            Your email
          </Field.Label>
          <Field.Control type="email" required autoComplete="email" className={control} />
          <Field.Error className="mt-2 block text-xs text-(--pf-accent)" match="valueMissing">
            Add your email so I can write back.
          </Field.Error>
          <Field.Error className="mt-2 block text-xs text-(--pf-accent)" match="typeMismatch">
            That email looks incomplete.
          </Field.Error>
        </Field.Root>
        <Field.Root name="message">
          <Field.Label className="text-xs font-bold tracking-widest uppercase">
            What should we grow?
          </Field.Label>
          <Field.Control
            required
            render={<textarea rows={2} />}
            className={cn(control, "resize-none")}
          />
          <Field.Error className="mt-2 block text-xs text-(--pf-accent)" match="valueMissing">
            A line or two is enough.
          </Field.Error>
        </Field.Root>
        <div className="flex min-h-14 items-end gap-6">
          <Button
            type="submit"
            className="cursor-pointer bg-white px-6 py-3 text-sm font-bold tracking-widest text-(--pf-blue) outline-0 transition-colors hover:bg-[#FDE047] hover:text-[#1e3a8a] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white active:translate-y-px"
          >
            SEND
          </Button>
          <div className="flex items-end gap-2">
            {Array.from({ length: Math.min(sent, 6) }, (_, index) => (
              <motion.div
                key={`sent-${String(index)}`}
                initial={reduced ? false : { clipPath: "inset(100% 0 0 0)" }}
                animate={{ clipPath: "inset(0% 0 0 0)" }}
                transition={{ duration: 0.7, ease: (time) => Math.ceil(time * 12) / 12 }}
              >
                <PixelBloom bloom={blooms[index % blooms.length]} stem={6} leaf className="h-12" />
              </motion.div>
            ))}
          </div>
          <output className="pb-3 text-xs">
            {sent > 0 ? "Planted. I reply within a week." : ""}
          </output>
        </div>
      </Form>
    </section>
  );
};
