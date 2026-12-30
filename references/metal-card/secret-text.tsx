import type { ComponentProps } from "react";
import { cn } from "cn";

const DIGIT_EM = 0.755;
const GAP_EM = 0.5;
const STAGGER_SECONDS = 0.5;

export interface SecretTextProps {
  keepLast?: number;
  maxWidth?: number;
  revealed: boolean;
  size?: number;
  value: string;
}

export const SecretText = ({
  className,
  keepLast = 0,
  maxWidth = 86,
  revealed,
  size,
  style,
  value,
  ...props
}: SecretTextProps & Omit<ComponentProps<"span">, keyof SecretTextProps>) => {
  const secrets = value.replaceAll(/[\s/]/gu, "").length - keepLast;

  const characters = Array.from(value, (character, index) => ({
    character,
    id: `${String(index)}${character}`,
    isGap: /[\s/]/u.test(character),
    isSecret:
      /[^\s/]/u.test(character) && value.slice(0, index).replaceAll(/[\s/]/gu, "").length < secrets,
  }));

  const ems = characters.reduce((sum, { isGap }) => sum + (isGap ? GAP_EM : DIGIT_EM), 0);

  const fontSize =
    size === undefined ? undefined : `${String(Math.min(size, maxWidth / Math.max(1, ems)))}cqw`;

  return (
    <span
      className={cn(
        "inline-flex leading-none whitespace-pre tabular-nums text-shadow-none",
        className,
      )}
      data-revealed={revealed ? "" : undefined}
      data-slot="secret-text"
      style={{ fontSize, ...style }}
      {...props}
    >
      {characters.map(({ character, id, isGap, isSecret }, index) => {
        const delay = `${String((index / characters.length) * STAGGER_SECONDS)}s`;
        const isShown = revealed || !isSecret;

        return (
          <span
            className="grid justify-items-start *:[grid-area:1/1]"
            key={id}
            style={{ width: `${String(isGap ? GAP_EM : DIGIT_EM)}em` }}
          >
            {isSecret ? (
              <span
                className={cn(
                  "ms-[0.12em] size-[0.26em] self-center rounded-full bg-current transition-[opacity,scale] duration-200 ease-out motion-reduce:transition-none",
                  revealed ? "scale-50 opacity-0" : "opacity-55",
                )}
                style={{ transitionDelay: delay }}
              />
            ) : null}
            <span
              className={cn(
                "bg-linear-to-b from-white to-[#c4c4c8] bg-clip-text text-transparent transition-[opacity,translate,filter] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none",
                isShown ? "" : "translate-y-[0.25em] opacity-0 blur-[3px]",
              )}
              style={{ transitionDelay: isSecret ? delay : "0s" }}
            >
              {character}
            </span>
          </span>
        );
      })}
    </span>
  );
};
