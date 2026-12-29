import { SegmentedControl } from "@repo/ui/components/segmented-control";
import { Popover, PopoverTrigger, PopoverContent } from "@repo/ui/components/popover";
import { ColorPicker, PICKER } from "./color-picker.tsx";
import { AngleField } from "./angle-field.tsx";
import { useId, useRef, useState } from "react";
import type { PointerEvent } from "react";
import { Trash2Icon, PlusIcon } from "lucide-react";
import { Button, ButtonPrimitive } from "@repo/ui/components/button";
import { cn } from "cn";
import { PROP_ROW, ROW_LABEL, ROW_GROUP } from "./control-row.ts";

interface VisualProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
}

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

export const CurveField = ({ label, value, onChange }: VisualProps) => {
  const id = useId();
  const [mode, setMode] = useState("edit");
  const stroke = useRef<{ x: number; y: number }[]>([]);
  const [draft, setDraft] = useState("");

  const draw = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = clamp((100 * (event.clientX - rect.left)) / rect.width);
    const y = clamp((100 * (event.clientY - rect.top)) / rect.height);
    const last = stroke.current.at(-1);

    if (last && Math.hypot(x - last.x, y - last.y) < 2) {
      return;
    }

    stroke.current.push({ x, y });
    setDraft(stroke.current.map((point) => `${point.x},${point.y}`).join(" "));
  };

  const finish = () => {
    const samples = stroke.current;
    setDraft("");

    if (samples.length < 2) {
      return;
    }

    const segments = Math.min(16, samples.length - 1);

    const point = (i: number) =>
      samples[
        Math.round(((samples.length - 1) * Math.max(0, Math.min(segments, i))) / segments)
      ] ?? { x: 0, y: 0 };

    const next = [point(0)];

    for (let i = 0; i < segments; i += 1) {
      const before = point(i - 1);
      const a = point(i);
      const b = point(i + 1);
      const after = point(i + 2);
      next.push(
        { x: clamp(a.x + (b.x - before.x) / 6), y: clamp(a.y + (b.y - before.y) / 6) },
        { x: clamp(b.x - (after.x - a.x) / 6), y: clamp(b.y - (after.y - a.y) / 6) },
        b,
      );
    }

    commit(next);
    setMode("edit");
  };

  const coords = value
    .split(" ")
    .filter((token) => token !== "M" && token !== "C")
    .map(Number);

  const points = Array.from({ length: coords.length / 2 }, (_, i) => ({
    x: coords[i * 2] ?? 0,
    y: coords[i * 2 + 1] ?? 0,
  }));

  const commit = (next: typeof points) => {
    onChange(
      next
        .map(({ x, y }, i) => {
          const prefix = i % 3 === 1 ? "C " : "";

          return `${i === 0 ? "M " : prefix}${x} ${y}`;
        })
        .join(" "),
    );
  };

  const move = (i: number, x: number, y: number) => {
    commit(points.map((point, index) => (index === i ? { x: clamp(x), y: clamp(y) } : point)));
  };

  const drag = (event: PointerEvent<HTMLButtonElement>, i: number) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) {
      return;
    }

    const rect = event.currentTarget.parentElement?.getBoundingClientRect();

    if (rect) {
      move(
        i,
        (100 * (event.clientX - rect.left)) / rect.width,
        (100 * (event.clientY - rect.top)) / rect.height,
      );
    }
  };

  return (
    <div>
      <div className="bg-background py-2.5">
        <div
          className={cn("relative mx-2.5 h-28", mode === "draw" && "touch-none cursor-crosshair")}
          onPointerDown={(event) => {
            if (mode === "draw" && event.button === 0) {
              stroke.current = [];
              event.currentTarget.setPointerCapture(event.pointerId);
              draw(event);
            }
          }}
          onPointerMove={(event) => {
            if (mode === "draw" && event.currentTarget.hasPointerCapture(event.pointerId)) {
              draw(event);
            }
          }}
          onPointerCancel={() => {
            setDraft("");
          }}
          onPointerUp={(event) => {
            if (mode === "draw" && event.currentTarget.hasPointerCapture(event.pointerId)) {
              draw(event);
              finish();
            }
          }}
        >
          <svg
            aria-hidden
            className="absolute inset-0 size-full"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
          >
            {mode === "edit" &&
              points.map(({ x, y }, i) => {
                const pivot = points[i % 3 === 1 ? i - 1 : i + 1];

                return i % 3 !== 0 && pivot ? (
                  <line
                    key={i}
                    x1={x}
                    y1={y}
                    x2={pivot.x}
                    y2={pivot.y}
                    stroke="currentColor"
                    opacity={0.25}
                    vectorEffect="non-scaling-stroke"
                  />
                ) : null;
              })}
            <path
              opacity={draft ? 0.15 : 1}
              d={value}
              stroke="currentColor"
              strokeWidth="1.5"
              fill="none"
              vectorEffect="non-scaling-stroke"
            />
            {draft && (
              <polyline
                points={draft}
                stroke="currentColor"
                fill="none"
                strokeWidth="1.5"
                vectorEffect="non-scaling-stroke"
              />
            )}
          </svg>
          {mode === "edit" &&
            points.map(({ x, y }, i) => (
              <ButtonPrimitive
                key={i}
                type="button"
                aria-label={`${label} point ${i + 1}, ${x}, ${y}`}
                className={cn(
                  "absolute grid size-4 -translate-1/2 cursor-grab touch-none place-items-center rounded-full before:size-2 before:rounded-full before:border before:border-foreground hover:before:scale-125 active:cursor-grabbing",
                  i % 3 === 0
                    ? "before:rounded-[2px] before:bg-foreground"
                    : "before:bg-background",
                )}
                style={{ left: `${x}%`, top: `${y}%` }}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                }}
                onPointerMove={(e) => {
                  drag(e, i);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && points.length < 49) {
                    e.preventDefault();
                    const end = points.at(-1);

                    if (end) {
                      const dx = end.x > 50 ? -15 : 15;
                      commit([
                        ...points,
                        { x: end.x + dx, y: 20 },
                        { x: end.x + dx * 2, y: 80 },
                        { x: end.x + dx * 3, y: 50 },
                      ]);
                    }
                  }

                  if ((e.key === "Delete" || e.key === "Backspace") && points.length > 4) {
                    e.preventDefault();
                    commit(points.toSpliced(Math.max(1, Math.ceil(i / 3) * 3 - 2), 3));
                  }

                  const step = e.shiftKey ? 10 : 1;

                  if (e.key.startsWith("Arrow")) {
                    e.preventDefault();
                    move(
                      i,
                      x +
                        Number(e.key === "ArrowRight") * step -
                        Number(e.key === "ArrowLeft") * step,
                      y + Number(e.key === "ArrowDown") * step - Number(e.key === "ArrowUp") * step,
                    );
                  }
                }}
              />
            ))}
        </div>
      </div>
      <div className={PROP_ROW}>
        <span className={ROW_LABEL} id={id} title="Enter adds a segment. Delete removes a segment.">
          {label}
        </span>
        <SegmentedControl
          className="-mr-1.5"
          labelId={id}
          value={mode}
          options={[
            { label: "Edit", value: "edit" },
            { label: "Draw", value: "draw" },
          ]}
          onChange={setMode}
        />
      </div>
    </div>
  );
};

const gradients = [
  { label: "Linear", value: "linear" },
  { label: "Radial", value: "radial" },
  { label: "Angular", value: "conic" },
];

export const GradientField = ({ label, value, onChange }: VisualProps) => {
  const id = useId();
  const kind = value.split("-")[0]?.toLowerCase();
  const [active, setActive] = useState(0);
  const angle = Number(/(?<angle>\d+)deg/iu.exec(value)?.groups?.angle ?? 0);

  const stops = Array.from(
    value.matchAll(/(?<color>#[\da-f]{6,8}) (?<position>\d+)%/giu),
    (match) => ({
      color: match.groups?.color ?? "#000000",
      position: Number(match.groups?.position),
    }),
  );

  const index = Math.min(active, stops.length - 1);
  const selected = stops[index];

  if (!selected) {
    return null;
  }

  const fill = (direction: number, list: typeof stops, mode = kind) => {
    const start =
      mode === "radial" ? "circle" : `${(mode === "conic" ? "from " : "") + direction}deg`;

    return `${mode}-gradient(${start}, ${list.map((stop) => `${stop.color} ${stop.position}%`).join(", ")})`;
  };

  const commit = (list: typeof stops) => {
    onChange(fill(angle, list));
  };

  const move = (i: number, n: number) => {
    commit(
      stops.map((s, j) =>
        i === j
          ? {
              ...s,
              position: Math.max(
                stops[i - 1]?.position ?? 0,
                Math.min(stops[i + 1]?.position ?? 100, clamp(n)),
              ),
            }
          : s,
      ),
    );
  };

  return (
    <Popover>
      <PopoverTrigger className={cn(PROP_ROW, "w-full cursor-pointer hover:bg-foreground/5")}>
        <span className={ROW_LABEL}>{label}</span>
        <span
          className="h-[18px] w-[84px] rounded-[5px] border border-foreground/10"
          style={{ backgroundImage: value }}
        />
      </PopoverTrigger>
      <PopoverContent align="end" aria-label={label} className={PICKER}>
        <div className={ROW_GROUP}>
          <div className={cn(PROP_ROW, "justify-center")}>
            <span id={id} className="sr-only">
              Gradient type
            </span>
            <SegmentedControl
              className="-mr-1.5"
              labelId={id}
              options={gradients}
              value={kind ?? "linear"}
              onChange={(mode) => {
                onChange(fill(angle, stops, mode));
              }}
            />
          </div>
          <div className={cn(PROP_ROW, "gap-1 pr-1")}>
            <div
              className="relative mx-2 h-4 flex-1 rounded-sm"
              style={{ backgroundImage: fill(90, stops, "linear") }}
            >
              {stops.map(({ color, position }, i) => (
                <ButtonPrimitive
                  type="button"
                  key={i}
                  aria-label={`${label} stop ${i + 1}`}
                  aria-pressed={index === i}
                  title={`${position}%`}
                  onKeyDown={(event) => {
                    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                      event.preventDefault();
                      setActive(i);
                      move(
                        i,
                        position +
                          (event.key === "ArrowRight" ? 1 : -1) * (event.shiftKey ? 10 : 1),
                      );
                    }
                  }}
                  className="absolute top-1/2 h-5 w-3 -translate-1/2 cursor-ew-resize touch-none rounded-sm aria-pressed:h-6 aria-pressed:w-4 border-2 border-white shadow-sm aria-pressed:z-10 aria-pressed:ring-2 aria-pressed:ring-foreground"
                  style={{ left: `${position}%`, backgroundColor: color }}
                  onClick={() => {
                    setActive(i);
                  }}
                  onPointerDown={(e) => {
                    setActive(i);
                    e.currentTarget.setPointerCapture(e.pointerId);
                  }}
                  onPointerMove={(e) => {
                    const rect = e.currentTarget.parentElement?.getBoundingClientRect();

                    if (rect && e.currentTarget.hasPointerCapture(e.pointerId)) {
                      move(i, (100 * (e.clientX - rect.left)) / rect.width);
                    }
                  }}
                />
              ))}
            </div>
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label="Add stop"
              disabled={stops.length >= 8}
              onClick={() => {
                const after = index === stops.length - 1 ? index - 1 : index;

                const position = Math.round(
                  ((stops[after]?.position ?? 0) + (stops[after + 1]?.position ?? 100)) / 2,
                );

                commit(stops.toSpliced(after + 1, 0, { ...selected, position }));
                setActive(after + 1);
              }}
            >
              <PlusIcon />
            </Button>
            <Button
              variant="ghost"
              size="icon-xs"
              className="ml-auto"
              aria-label="Remove stop"
              disabled={stops.length <= 2}
              onClick={() => {
                commit(stops.filter((s, i) => i !== index));
              }}
            >
              <Trash2Icon />
            </Button>
          </div>
          {kind !== "radial" && (
            <AngleField
              label="Angle"
              value={angle}
              onChange={(n) => {
                onChange(fill(n, stops));
              }}
            />
          )}
          <ColorPicker
            alpha
            key={index}
            label={`${label} stop`}
            value={selected.color}
            onChange={(color) => {
              commit(stops.map((stop, i) => (i === index ? { ...stop, color } : stop)));
            }}
          />
        </div>
      </PopoverContent>
    </Popover>
  );
};
