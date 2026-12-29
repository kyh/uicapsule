"use client";

import { useEffect, useRef } from "react";
import type { ComponentProps, CSSProperties, KeyboardEvent, PointerEvent } from "react";
import { Toggle } from "@base-ui/react/toggle";
import { motion, useMotionValue } from "motion/react";
import { cn } from "cn";

import { BackCover, BookFace, FirstPage, FrontCover, InsideCover, Spine } from "./book-faces";
import type { BookBack, BookPage } from "./book-faces";
import { HalftoneCanvas } from "./halftone-canvas";
import { useBookLight } from "./use-book-light";
import { useBookMotion } from "./use-book-motion";

const FONTS = "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&display=swap";

const SPREAD = 700;

const FRONT_VIEW = 480 + 210;

const SIDE_VIEW = 460;

const DEFAULT_BACK: BookBack = {
  blurb:
    "Lattice examines the quiet frameworks underneath modern life. By taking apart the models that steer what we see, Marrow finds a landscape where choice is a procedure. Part critique and part field guide, it shows how a grid of yes and no becomes a world.",
  details: [
    ["Format", "Paperback"],
    ["ISBN", "000-0-00-000000-0"],
    ["Pages", "342"],
    ["Publisher", "Gridhouse"],
    ["Size", "140x210mm"],
    ["Printed in", "Two inks"],
    ["Stock", "Uncoated"],
    ["Typeface", "Inter"],
  ],
  headline: "The Architecture of Choice",
  price: "$35.00",
  tags: ["System architecture", "Displacement v.1"],
};

const DEFAULT_PAGE: BookPage = {
  body: [
    "Put one dot on an empty page and you have made a mark. Put a second beside it and you have made a rule.",
    "Everything after that is repetition. A lattice asks one question at every crossing, and it is always the same question: ink or paper. Ask it often enough and the answers turn into weather, faces, maps.",
  ],
  chapter: "01",
  folio: "7",
  title: "The First Cell",
};

const KEY_TURNS = new Map<string, readonly [yaw: number, pitch: number]>([
  ["ArrowDown", [0, -10]],
  ["ArrowLeft", [-20, 0]],
  ["ArrowRight", [20, 0]],
  ["ArrowUp", [0, 10]],
]);

const EDGE_LINES =
  "bg-[#fcfcfa] [background-image:repeating-linear-gradient(var(--edge-lines),rgb(0_0_0/0.07)_0_1px,transparent_1px_2.5px)]";

export interface DitherBookProps {
  author?: string;
  /** Sways, opens and turns over on its own until someone touches it. */
  autoPlay?: boolean;
  back?: BookBack;
  category?: string;
  /** Rows of dots on the cover. */
  density?: number;
  /** How fast the cover art drifts; 0 holds it still. */
  drift?: number;
  /** Seconds a thrown book keeps turning. */
  inertia?: number;
  ink?: string;
  page?: BookPage;
  paper?: string;
  /** Printed on the inside of the cover. */
  note?: string;
  publisher?: string;
  /** Degrees turned per pixel dragged. */
  sensitivity?: number;
  size?: number;
  subtitle?: string;
  /** How far dots swell under the pointer, 0 to 1. */
  swell?: number;
  thickness?: number;
  title?: string;
}

export const DitherBook = ({
  author = "Ilse Marrow",
  autoPlay = true,
  back = DEFAULT_BACK,
  category = "Theory / Technology",
  density = 42,
  drift = 1,
  inertia = 1,
  ink = "#0a1fdb",
  page = DEFAULT_PAGE,
  paper = "#f4f4f0",
  note = "Writes about grids, queues and the other things that decide for us.",
  publisher = "Gridhouse",
  sensitivity = 0.45,
  size = 1,
  subtitle = "Algorithmic Systems and the Architecture of Choice.",
  swell = 0.8,
  thickness = 46,
  title = "Lattice",
  className,
  style,
  ...props
}: DitherBookProps & Omit<ComponentProps<"section">, keyof DitherBookProps>) => {
  const rootRef = useRef<HTMLElement>(null);
  const drag = useRef({ from: 0, moved: false, width: 1, x: 0, y: 0 });
  const fit = useMotionValue(1);
  const coordinates = useMotionValue("X: 0 Y: 1");
  const book = useBookMotion({ autoPlay, inertia, sensitivity });

  useEffect(() => {
    const root = rootRef.current;

    if (!root) {
      return () => null;
    }

    const measure = () => {
      const { clientHeight, clientWidth } = root;
      const unit = Math.min(clientHeight / FRONT_VIEW, clientWidth / SIDE_VIEW) * size;

      fit.set(unit > 0 ? Math.min(1, clientWidth / (SPREAD * unit)) : 1);
    };

    const observer = new ResizeObserver(measure);

    observer.observe(root);
    measure();

    return () => {
      observer.disconnect();
    };
  }, [fit, size]);

  const light = useBookLight({ book, fit, thickness });

  const {
    insideVisibility,
    leaf,
    pageShadow,
    scale,
    shades,
    shadowHeight,
    shadowShift,
    shadowWidth,
    sheen,
    shift,
    swing,
  } = light;

  const coverFacesUs = () =>
    Math.cos(((book.turned.get() - book.cover.get()) * Math.PI) / 180) > -0.25;

  const onKeyDown = (event: KeyboardEvent) => {
    const step = KEY_TURNS.get(event.key);

    if (step) {
      event.preventDefault();
      book.turn.by(step[0], step[1]);
    } else if (event.key === "Home") {
      event.preventDefault();
      book.rest();
    }
  };

  const grab = (event: PointerEvent<HTMLElement>, from = 0) => {
    const face = event.currentTarget.closest("[data-slot=dither-book-cover]");

    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      from,
      moved: false,
      width: face?.clientWidth ?? 1,
      x: event.clientX,
      y: event.clientY,
    };
  };

  const pullHandlers = {
    onLostPointerCapture: () => {
      book.pull.end(!drag.current.moved);
    },
    onPointerCancel: () => {
      drag.current.moved = true;
    },
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      if (event.isPrimary && event.button === 0) {
        event.stopPropagation();
        grab(event, book.pull.start());
      }
    },
    onPointerEnter: (event: PointerEvent<HTMLElement>) => {
      if (event.pointerType === "mouse") {
        book.hint(true);
      }
    },
    onPointerLeave: () => {
      book.hint(false);
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        const travel = event.clientX - drag.current.x;

        event.stopPropagation();
        drag.current.moved ||= Math.abs(travel) > 4;

        if (drag.current.moved) {
          book.pull.move(drag.current.from, travel / (drag.current.width * scale.get()));
        }
      }
    },
  };

  const theme: CSSProperties & Record<`--${string}`, string> = {
    "--book-depth": `calc(var(--spacing) * ${String(thickness)})`,
    "--book-ink": ink,
    "--book-paper": paper,
    "--spacing": `calc(min(100cqh / ${String(FRONT_VIEW)}, 100cqw / ${String(SIDE_VIEW)}) * ${String(size)})`,
  };

  return (
    <section
      data-slot="dither-book"
      aria-label={`${title} by ${author}`}
      className={cn(
        "relative size-full min-h-80 touch-pan-y antialiased select-none [container-type:size]",
        className,
      )}
      style={style}
      {...props}
      ref={rootRef}
    >
      <link rel="stylesheet" href={FONTS} precedence="default" />
      <div
        style={theme}
        data-grip={book.grip}
        className="absolute inset-0 flex cursor-grab items-center justify-center [perspective:--spacing(1500)] data-[grip=cover]:cursor-grabbing data-[grip=turn]:cursor-grabbing"
      >
        <motion.div
          aria-hidden="true"
          style={{ scaleX: shadowWidth, scaleY: shadowHeight, x: shadowShift }}
          className="pointer-events-none absolute h-440 w-300 translate-y-30 rounded-[4px] bg-black/25 blur-[calc(var(--spacing)*32)]"
        />
        <motion.div
          data-slot="dither-book-body"
          className="relative h-480 w-320 will-change-transform transform-3d"
          style={{ rotateX: book.pitch, rotateY: book.turned, scale, x: shift }}
          onPointerCancel={() => {
            drag.current.moved = true;
          }}
          onPointerDown={(event) => {
            if (event.isPrimary && event.button === 0) {
              grab(event);
              book.turn.start();
            }
          }}
          onPointerMove={(event) => {
            if (event.currentTarget.hasPointerCapture(event.pointerId)) {
              const last = drag.current;

              last.moved ||= Math.hypot(event.clientX - last.x, event.clientY - last.y) > 4;

              if (last.moved) {
                book.turn.move(event.clientX - last.x, event.clientY - last.y);
                last.x = event.clientX;
                last.y = event.clientY;
              }
            } else if (event.pointerType === "mouse" && book.grip === "none") {
              book.hold(false);
            }
          }}
          onLostPointerCapture={(event) => {
            if (event.target === event.currentTarget) {
              book.turn.end();

              if (!drag.current.moved) {
                book.setOpen(!book.open);
              }
            }
          }}
        >
          <BookFace
            shade={shades.edge}
            className={cn(
              EDGE_LINES,
              "[--edge-lines:90deg] inset-y-2 left-1/2 -ml-[calc(var(--book-depth)/2)] w-(--book-depth) [transform:translateX(--spacing(158))_rotateY(90deg)]",
            )}
          />
          <BookFace
            shade={shades.top}
            className={cn(
              EDGE_LINES,
              "[--edge-lines:0deg] inset-x-2 top-1/2 -mt-[calc(var(--book-depth)/2)] h-(--book-depth) [transform:translateY(--spacing(-238))_rotateX(90deg)]",
            )}
          />
          <BookFace
            shade={shades.bottom}
            className={cn(
              EDGE_LINES,
              "[--edge-lines:0deg] inset-x-2 top-1/2 -mt-[calc(var(--book-depth)/2)] h-(--book-depth) [transform:translateY(--spacing(238))_rotateX(-90deg)]",
            )}
          />
          <BookFace
            data-slot="dither-book-spine"
            shade={shades.spine}
            className="inset-y-0 left-1/2 -ml-[calc(var(--book-depth)/2)] w-(--book-depth) bg-[color-mix(in_srgb,var(--book-paper)_95%,#8a8472)] [transform:translateX(--spacing(-160))_rotateY(-90deg)]"
          >
            <Spine author={author} title={title} />
          </BookFace>
          <BookFace
            data-slot="dither-book-back"
            shade={shades.back}
            className="inset-0 bg-(--book-paper) [transform:rotateY(180deg)_translateZ(calc(var(--book-depth)/2))]"
          >
            <BackCover back={back} />
          </BookFace>

          <BookFace
            shade={shades.page}
            className="inset-y-2 right-2 left-1 bg-[#f7f6f2] [transform:translateZ(calc(var(--book-depth)/2-var(--spacing)*1.6))]"
          />
          <div className="absolute inset-y-2 right-2 left-1 [transform:translateZ(calc(var(--book-depth)/2-var(--spacing)*0.8))] transform-3d">
            <motion.div
              style={{ rotateY: leaf }}
              className="absolute inset-0 origin-left transform-3d"
            >
              <BookFace
                data-slot="dither-book-page"
                shade={shades.page}
                className="inset-0 bg-[#fbfaf6]"
              >
                <FirstPage page={page} title={title} />
                <div className="absolute inset-0 bg-linear-to-r from-black/20 via-black/3 via-12% to-transparent to-30%" />
                <motion.div
                  style={{ opacity: pageShadow }}
                  className="absolute inset-0 bg-linear-to-r from-black via-black/50 to-black/20"
                />
              </BookFace>
              <div className="absolute inset-0 bg-[#f7f6f2] backface-hidden [transform:rotateY(180deg)]" />
            </motion.div>
          </div>

          <div className="absolute inset-0 [transform:translateZ(calc(var(--book-depth)/2))] transform-3d">
            <motion.div
              data-slot="dither-book-cover"
              style={{ rotateY: swing }}
              className="absolute inset-0 origin-left transform-3d"
            >
              <BookFace
                shade={shades.cover}
                className="inset-0 bg-(--book-paper) shadow-[inset_1px_0_0_rgb(255_255_255/0.5),inset_-1px_0_0_rgb(0_0_0/0.05)]"
              >
                <FrontCover
                  author={author}
                  category={category}
                  coordinates={coordinates}
                  publisher={publisher}
                  subtitle={subtitle}
                  title={title}
                >
                  <HalftoneCanvas
                    look={{ density, ink, paper, swell }}
                    speed={drift}
                    ghost={book.touring}
                    visible={coverFacesUs}
                    onCell={(cell) => {
                      coordinates.set(
                        cell ? `X: ${String(cell.column)} Y: ${String(cell.row)}` : "X: 0 Y: 1",
                      );
                    }}
                  />
                </FrontCover>
                <motion.div
                  className="pointer-events-none absolute inset-0 mix-blend-overlay"
                  style={{ background: sheen }}
                />
                <div className="pointer-events-none absolute inset-y-0 left-7 w-3 bg-linear-to-r from-black/7 to-white/40" />
                <div
                  data-slot="dither-book-edge"
                  {...pullHandlers}
                  className="absolute inset-y-0 right-0 w-32 hover:w-72 cursor-grab touch-pan-y active:cursor-grabbing"
                />
              </BookFace>
              <BookFace
                shade={shades.inside}
                className="inset-0 [transform:rotateY(180deg)]"
                style={{ visibility: insideVisibility }}
              >
                <InsideCover author={author} note={note} />
                <div className="pointer-events-none absolute inset-0 bg-linear-to-l from-black/25 via-transparent via-14% to-transparent" />
                <div
                  data-slot="dither-book-edge"
                  {...pullHandlers}
                  className="absolute inset-y-0 left-0 w-40 cursor-grab touch-pan-y active:cursor-grabbing"
                />
              </BookFace>
            </motion.div>
          </div>
        </motion.div>
        <Toggle
          data-slot="dither-book-toggle"
          aria-label={`Open ${title}`}
          pressed={book.open}
          onPressedChange={(open) => {
            book.hold(false);
            book.setOpen(open);
          }}
          onKeyDown={onKeyDown}
          className="pointer-events-none absolute h-560 w-400 max-w-[calc(100%-12px)] data-pressed:w-720 rounded-[calc(var(--spacing)*14)] outline-0 outline-offset-0 outline-[#111111]/55 focus-visible:outline-2"
        />
      </div>
    </section>
  );
};
