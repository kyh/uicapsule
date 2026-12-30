import type { ComponentProps, HTMLAttributes, MouseEvent, ReactNode } from "react";
import type { MotionValue } from "motion/react";

import { cn } from "cn";
import { motion, useMotionValue, useTransform } from "motion/react";

import type { GridPatternProps } from "./grid-pattern";
import { GridPattern } from "./grid-pattern";

type CardGridProps = Omit<GridPatternProps, "width" | "height">;

const Pattern = ({
  mouseX,
  mouseY,
  ...gridProps
}: CardGridProps & {
  mouseX: MotionValue<number>;
  mouseY: MotionValue<number>;
}) => {
  const maskImage = useTransform(
    () =>
      `radial-gradient(1000px at ${mouseX.get()}px ${mouseY.get()}px, rgba(255,255,255,.5), transparent 40%)`,
  );

  const style = { WebkitMaskImage: maskImage, maskImage };

  return (
    <div className="pointer-events-none">
      <div className="absolute inset-0 rounded-2xl [mask-image:linear-gradient(white,transparent)] transition duration-300 group-hover:opacity-50">
        <GridPattern
          width={72}
          height={56}
          x="50%"
          className="absolute inset-x-0 inset-y-[-30%] h-[160%] w-full fill-white/[0.025] stroke-white/5"
          {...gridProps}
        />
      </div>
      <motion.div
        className="absolute inset-0 rounded-2xl bg-gradient-to-r from-(--emerald-card-from) to-(--emerald-card-to) opacity-0 transition duration-300 group-hover:opacity-100"
        style={style}
      />
      <motion.div
        className="absolute inset-0 rounded-2xl opacity-0 mix-blend-overlay transition duration-300 group-hover:opacity-100"
        style={style}
      >
        <GridPattern
          width={72}
          height={56}
          x="50%"
          className="absolute inset-x-0 inset-y-[-30%] h-[160%] w-full fill-white/[0.025] stroke-white/10"
          {...gridProps}
        />
      </motion.div>
    </div>
  );
};

const Card = ({ className, ...props }: HTMLAttributes<HTMLDivElement>) => (
  <div
    data-slot="card"
    className={cn("bg-(--card) flex flex-col gap-3 overflow-hidden border p-3", className)}
    {...props}
  />
);

export const HighlightCard = ({
  className,
  gridProps,
  children,
  pattern = null,
  ...props
}: {
  className?: string;
  gridProps?: CardGridProps;
  pattern?: ReactNode;
  children?: ReactNode;
} & ComponentProps<typeof Card>) => {
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  const onMouseMove = ({ currentTarget, clientX, clientY }: MouseEvent) => {
    const { left, top } = currentTarget.getBoundingClientRect();
    mouseX.set(clientX - left);
    mouseY.set(clientY - top);
  };

  return (
    <Card
      className={cn("group shadow-highlight relative rounded-2xl bg-zinc-900/90", className)}
      onMouseMove={onMouseMove}
      {...props}
    >
      {pattern}
      <Pattern {...gridProps} mouseX={mouseX} mouseY={mouseY} />
      <div className="absolute inset-0 rounded-2xl ring-1 ring-white/0 ring-inset group-hover:ring-white/5" />
      <div className="relative h-full">{children}</div>
    </Card>
  );
};
