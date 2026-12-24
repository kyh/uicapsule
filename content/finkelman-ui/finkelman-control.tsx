"use client";

import { cn } from "cn";
import { useEffect, useRef, useState } from "react";
import type { ComponentProps } from "react";

import { FINKELMAN_SETS, repositoryOf } from "./finkelman-sets";
import type { FinkelmanControlSpec, FinkelmanSet } from "./finkelman-sets";
import { setFinkelmanSound } from "./finkelman-sound";
import { connectControl, triggerOf } from "./finkelman-wiring";
import type { FinkelmanElement } from "./finkelman-wiring";

const noop = () => null;

const ROOM = 0.72;
const TALLEST = 285;

type FinkelmanSource = (set: FinkelmanSet, control: FinkelmanControlSpec) => string;

const repository = (set: FinkelmanSet) =>
  `https://cdn.jsdelivr.net/gh/${repositoryOf(set)}@${set.revision}/`;

let sourceOf: FinkelmanSource = (set, control) => `${repository(set)}${control.file}`;

/**
 * Where each control's script loads from: by default its repository at one commit, on jsDelivr.
 * To serve your own copies, return their address. `npx shadcn@latest add @uicapsule/finkelman-ui/loud-ui/slider`
 * writes `public/loud-ui/slider.js`, which is `/${set.id}/${control.name}.js`; Aura Clash keeps
 * its folders, so its scripts are at `/${set.id}/${control.file}`.
 */
export const setFinkelmanSource = (next: FinkelmanSource) => {
  sourceOf = next;
};

const scripts = new Map<string, HTMLScriptElement>();

const scriptFor = (src: string, module = false) => {
  const found = scripts.get(src);

  if (found) {
    return found;
  }

  const script = document.createElement("script");
  script.src = src;

  if (module) {
    script.type = "module";
  }

  script.crossOrigin = "anonymous";
  script.addEventListener("error", () => {
    scripts.delete(src);
    script.remove();
  });
  scripts.set(src, script);
  document.head.append(script);

  return script;
};

const furnish = (
  el: HTMLElement,
  attributes: Readonly<Record<string, string>> | undefined,
  text: string | undefined,
) => {
  for (const [name, value] of Object.entries(attributes ?? {})) {
    el.setAttribute(name, value);
  }

  if (text !== undefined) {
    el.append(text);
  }

  return el;
};

const build = (spec: FinkelmanControlSpec) => {
  const el = furnish(document.createElement(spec.tag), spec.attributes, spec.text);

  for (const slot of spec.slots ?? []) {
    el.append(furnish(document.createElement(slot.tag), slot.attributes, slot.text));
  }

  return el;
};

const findControl = (id: string) => {
  const [setId, name] = id.split("/");
  const set = FINKELMAN_SETS.find((candidate) => candidate.id === setId);
  const spec = set?.controls.find((candidate) => candidate.name === name);

  return set && spec ? { set, spec } : null;
};

const useNear = () => {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    if (!ref.current) {
      return noop;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        setNear(entries.at(-1)?.isIntersecting ?? false);
      },
      { rootMargin: "50% 0px" },
    );

    observer.observe(ref.current);

    return () => {
      observer.disconnect();
    };
  }, []);

  return [ref, near] as const;
};

const fitTo = (el: HTMLElement, room: number) => {
  el.style.removeProperty("zoom");
  const width = el.offsetWidth;

  if (width > room) {
    el.style.setProperty("zoom", (room / width).toFixed(3));
  }
};

type Status = "loading" | "ready" | "failed";

const LiveElement = ({
  id,
  set,
  spec,
  sound,
  onRetry,
}: {
  id: string;
  set: FinkelmanSet;
  spec: FinkelmanControlSpec;
  sound: boolean;
  onRetry: () => void;
}) => {
  const host = useRef<HTMLDivElement>(null);
  const element = useRef<FinkelmanElement>(null);
  const stop = useRef<(() => void) | null>(null);
  const audible = useRef(sound);
  const [status, setStatus] = useState<Status>("loading");
  const trigger = triggerOf(id);

  useEffect(() => {
    audible.current = sound;
    setFinkelmanSound(sound);
  }, [sound]);

  useEffect(() => {
    const script = scriptFor(sourceOf(set, spec), set.module);
    let live = true;
    let disconnect: (() => void) | null = null;

    const fit = new ResizeObserver(() => {
      if (host.current && element.current) {
        fitTo(element.current, host.current.clientWidth);
      }
    });

    const fail = () => {
      setStatus("failed");
    };

    const mount = async () => {
      await customElements.whenDefined(spec.tag);

      if (!live || !host.current) {
        return;
      }

      setFinkelmanSound(audible.current);
      const el = build(spec);
      disconnect = connectControl(id, el, repository(set));
      host.current.replaceChildren(el);
      element.current = el;
      fit.observe(host.current);
      fit.observe(el);
      setStatus("ready");
    };

    script.addEventListener("error", fail);
    void mount();

    return () => {
      live = false;
      fit.disconnect();
      script.removeEventListener("error", fail);
      stop.current?.();
      disconnect?.();
      element.current?.remove();
    };
  }, [id, set, spec]);

  return (
    <>
      <div ref={host} className="w-full text-center" style={{ maxWidth: spec.width }} />
      {status === "loading" ? (
        <span
          aria-hidden
          className="absolute top-1/2 left-1/2 size-10 -translate-1/2 animate-pulse rounded-full border-2 border-current opacity-20"
        />
      ) : null}
      {status === "failed" ? (
        <button
          type="button"
          className="cursor-pointer text-sm underline underline-offset-4"
          onClick={onRetry}
        >
          Couldn’t load it. Try again
        </button>
      ) : null}
      {status === "ready" && trigger ? (
        <button
          type="button"
          data-slot="finkelman-control-trigger"
          className="absolute top-full mt-1 cursor-pointer rounded-full after:absolute after:-inset-x-2 after:-inset-y-2.5 border border-current/25 px-3.5 py-1.5 text-[13px] leading-none font-medium transition-colors hover:border-current/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
          onClick={() => {
            stop.current?.();
            stop.current = element.current ? trigger.run(element.current) : null;
          }}
        >
          {trigger.label}
        </button>
      ) : null}
    </>
  );
};

interface FinkelmanControlOwnProps {
  /** `<set>/<control>`, as in `npx shadcn@latest add @uicapsule/finkelman-ui/<set>/<control>`. */
  control: string;
  sound?: boolean;
}

type FinkelmanControlProps = Omit<
  ComponentProps<"div">,
  "children" | keyof FinkelmanControlOwnProps
> &
  FinkelmanControlOwnProps;

/** One of Finkelman's custom elements, mounted while it is near the screen. */
const FinkelmanControl = ({
  control,
  sound = true,
  className,
  style,
  ...props
}: FinkelmanControlProps) => {
  const [stage, near] = useNear();
  const [attempt, setAttempt] = useState(0);
  const found = findControl(control);

  if (!found) {
    return null;
  }

  return (
    <div
      data-slot="finkelman-control"
      className={cn("relative flex w-full min-w-0 flex-col items-center justify-center", className)}
      style={{ minHeight: Math.min(TALLEST, Math.round(found.spec.height * ROOM)), ...style }}
      {...props}
      ref={stage}
    >
      {near ? (
        <LiveElement
          key={`${control}:${attempt}`}
          id={control}
          set={found.set}
          spec={found.spec}
          sound={sound}
          onRetry={() => {
            setAttempt((n) => n + 1);
          }}
        />
      ) : null}
    </div>
  );
};

export { FinkelmanControl };
