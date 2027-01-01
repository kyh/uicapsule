"use client";

import { cn } from "cn";
import { useEffect, useRef, useState } from "react";
import type { ComponentProps } from "react";

import { copyOf, FINKELMAN_SETS, repositoryOf, revisionOf } from "./finkelman-sets";
import type { FinkelmanControlSpec, FinkelmanSet } from "./finkelman-sets";
import { setFinkelmanSound } from "./finkelman-sound";
import { connectControl, triggerOf } from "./finkelman-wiring";
import type { FinkelmanElement } from "./finkelman-wiring";

const GITHUB = "https://cdn.jsdelivr.net/gh/";
const ASSETS = "https://d24l2zb4cwkekfpl.public.blob.vercel-storage.com/";

const isFirstSource = (attempt: number) => attempt % 2 === 0;

const repository = (set: FinkelmanSet, attempt: number) =>
  isFirstSource(attempt)
    ? `${GITHUB}${repositoryOf(set)}@${revisionOf(set)}/`
    : `${ASSETS}${copyOf(set, revisionOf(set))}`;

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

const NARROWEST = 340;

const fitTo = (
  host: HTMLElement,
  el: HTMLElement,
  stage: HTMLElement,
  { widest, narrowest = NARROWEST }: { widest: number; narrowest: number | undefined },
) => {
  const width = Math.min(widest, Math.max(narrowest, stage.clientWidth));

  host.style.setProperty("width", `${width}px`);

  const drawn = Math.max(width, el.offsetWidth);

  host.style.setProperty("width", `${drawn}px`);

  const scale = Math.min(
    1,
    stage.clientWidth / drawn,
    stage.clientHeight / Math.max(1, el.offsetHeight),
  );

  host.style.setProperty("zoom", scale.toFixed(3));
};

const sizeTo = (
  host: HTMLElement,
  stage: HTMLElement,
  { height, room = [0, 0], width }: FinkelmanControlSpec,
  { property, unit = "", unscaled }: NonNullable<FinkelmanSet["size"]>,
) => {
  const scale = Math.min(1, stage.clientWidth / width, stage.clientHeight / height);

  host.style.setProperty(property, `${(unscaled * scale).toFixed(3)}${unit}`);
  host.style.setProperty(
    "padding-block",
    room.map((px) => `${Math.round(px * scale)}px`).join(" "),
  );
};

type Status = "loading" | "ready" | "failed";

const LiveElement = ({
  id,
  set,
  spec,
  sound,
  attempt,
  onRetry,
}: {
  id: string;
  set: FinkelmanSet;
  spec: FinkelmanControlSpec;
  sound: boolean;
  attempt: number;
  onRetry: () => void;
}) => {
  const stage = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const element = useRef<FinkelmanElement>(null);
  const stop = useRef<(() => void) | null>(null);
  const audible = useRef(sound);
  const retry = useRef(onRetry);
  const [status, setStatus] = useState<Status>("loading");
  const trigger = triggerOf(id);

  useEffect(() => {
    retry.current = onRetry;
  });

  useEffect(() => {
    audible.current = sound;
    setFinkelmanSound(sound);
  }, [sound]);

  useEffect(() => {
    const script = scriptFor(`${repository(set, attempt)}${spec.file}`, set.module);
    let live = true;
    let disconnect: (() => void) | null = null;

    const resize = () => {
      if (!stage.current || !host.current) {
        return;
      }

      if (set.size) {
        sizeTo(host.current, stage.current, spec, set.size);
      } else if (element.current) {
        fitTo(host.current, element.current, stage.current, {
          narrowest: set.narrowest,
          widest: spec.width,
        });
      }
    };

    const fit = new ResizeObserver(resize);

    const fail = () => {
      if (isFirstSource(attempt)) {
        retry.current();
      } else {
        setStatus("failed");
      }
    };

    const mount = async () => {
      await customElements.whenDefined(spec.tag);

      if (!live || !stage.current || !host.current) {
        return;
      }

      setFinkelmanSound(audible.current);
      const el = build(spec);
      disconnect = connectControl(id, el, repository(set, attempt));
      resize();
      host.current.replaceChildren(el);
      element.current = el;
      fit.observe(stage.current);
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
  }, [attempt, id, set, spec]);

  return (
    <>
      <div ref={stage} className="grid min-h-0 w-full flex-1 place-items-center">
        <div ref={host} className="text-center" />
      </div>
      {status === "loading" ? (
        <span
          aria-hidden
          className="absolute top-1/2 left-1/2 size-10 -translate-1/2 animate-pulse rounded-full border-2 border-current opacity-20"
        />
      ) : null}
      {status === "failed" ? (
        <button
          type="button"
          className="absolute top-1/2 left-1/2 -translate-1/2 cursor-pointer text-sm whitespace-nowrap underline underline-offset-4"
          onClick={onRetry}
        >
          Couldn’t load it. Try again
        </button>
      ) : null}
      {status === "ready" && trigger ? (
        <button
          type="button"
          data-slot="finkelman-control-trigger"
          className="relative mt-3 mb-1.5 cursor-pointer rounded-full after:absolute after:-inset-x-2 after:-inset-y-2.5 border border-current/25 px-3.5 py-1.5 text-[13px] leading-none font-medium transition-colors hover:border-current/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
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

/** One of Finkelman's custom elements, scaled down to fit its parent when it has to be. */
const FinkelmanControl = ({
  control,
  sound = true,
  className,
  ...props
}: FinkelmanControlProps) => {
  const [attempt, setAttempt] = useState(0);
  const found = findControl(control);

  if (!found) {
    return null;
  }

  return (
    <div
      data-slot="finkelman-control"
      className={cn("relative flex size-full min-w-0 flex-col items-center", className)}
      {...props}
    >
      <LiveElement
        key={`${control}:${attempt}`}
        id={control}
        set={found.set}
        spec={found.spec}
        sound={sound}
        attempt={attempt}
        onRetry={() => {
          setAttempt((n) => n + 1);
        }}
      />
    </div>
  );
};

export { FinkelmanControl };
