import { useTransform } from "motion/react";
import type { MotionValue } from "motion/react";

import { BOOK_WIDTH, coverNormal, faceShade } from "./book-pose";
import type { BookMotion } from "./use-book-motion";

const useShade = ({ pitch, turned }: BookMotion, x: number, y: number, z: number) =>
  useTransform(() => faceShade({ x, y, z }, turned.get(), pitch.get()));

interface BookLightOptions {
  book: BookMotion;
  /** Scale that keeps the open spread inside its container. */
  fit: MotionValue<number>;
  thickness: number;
}

/** Everything that follows from the pose: how the spread is framed, and how each face is lit. */
export const useBookLight = ({ book, fit, thickness }: BookLightOptions) => {
  const { cover, pitch, turned } = book;
  const openness = useTransform(cover, (angle) => (1 - Math.cos((angle * Math.PI) / 180)) / 2);

  const scale = useTransform(() => 1 + (fit.get() - 1) * openness.get());

  const shift = useTransform(
    () => `calc(var(--spacing) * ${String(openness.get() * BOOK_WIDTH * 0.47 * scale.get())})`,
  );

  const swing = useTransform(cover, (angle) => -angle);
  const leaf = useTransform(cover, (angle) => -Math.max(0, Math.sin((angle * Math.PI) / 164)) * 13);

  const pageShadow = useTransform(openness, (value) =>
    value < 0.0008 ? 0 : 0.5 * (1 - value) ** 1.4,
  );

  const sheen = useTransform(turned, (yaw) => {
    const strength = Math.min(0.3, Math.max(0, (Math.abs(yaw % 360) - 10) / 40));

    return `linear-gradient(${String(yaw * 1.5 + 120)}deg, rgb(255 255 255 / 0) 0%, rgb(255 255 255 / ${String(strength)}) 40%, rgb(255 255 255 / 0) 100%)`;
  });

  const overhang = useTransform(cover, (angle) => Math.max(0, -Math.cos((angle * Math.PI) / 180)));

  const shadowShift = useTransform(
    () =>
      `calc(var(--spacing) * ${String((openness.get() * 0.47 - overhang.get() * 0.5) * BOOK_WIDTH * scale.get())})`,
  );

  const shadowWidth = useTransform(() => {
    const angle = (turned.get() * Math.PI) / 180;

    const closed =
      (Math.abs(Math.cos(angle)) * BOOK_WIDTH + Math.abs(Math.sin(angle)) * thickness) / BOOK_WIDTH;

    return scale.get() * closed * (1 + overhang.get() * Math.cos(angle) ** 2);
  });

  const shadowHeight = useTransform(
    () => scale.get() * (0.25 + 0.77 * Math.cos((pitch.get() * Math.PI) / 180)),
  );

  const shades = {
    back: useShade(book, 0, 0, -1),
    bottom: useShade(book, 0, 1, 0),
    cover: useTransform(() => faceShade(coverNormal(cover.get()), turned.get(), pitch.get())),
    edge: useShade(book, 1, 0, 0),
    inside: useTransform(() =>
      faceShade(coverNormal(cover.get() - 180), turned.get(), pitch.get()),
    ),
    page: useShade(book, 0, 0, 1),
    spine: useShade(book, -1, 0, 0),
    top: useShade(book, 0, -1, 0),
  };

  const insideVisibility = useTransform(cover, (angle) => (angle > 0.4 ? "visible" : "hidden"));

  return {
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
  };
};
