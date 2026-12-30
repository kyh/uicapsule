import type { ComponentProps, ReactNode } from "react";
import { useId } from "react";
import { cn } from "cn";

const INK = "#4a2a00";

const EYES = (
  <>
    <ellipse cx="7" cy="8" rx="1.3" ry="2.1" fill={INK} />
    <ellipse cx="13" cy="8" rx="1.3" ry="2.1" fill={INK} />
  </>
);

const FACES = {
  "(H)": (
    <>
      <path d="M2.4 6h15.2v1.2c0 2.6-1.3 4-3.4 4-2 0-3.3-1.2-3.7-3.2h-1c-.4 2-1.7 3.2-3.7 3.2-2.1 0-3.4-1.4-3.4-4z" />
      <path d="M4 7.2h2L4.6 9zM12.4 7.2h2L13 9z" fill="#9adcff" />
      <path d="M6.5 13.6c1.8 1.7 5.2 1.7 7 0" fill="none" stroke={INK} strokeWidth="1.3" />
    </>
  ),
  ":(": (
    <>
      {EYES}
      <path
        d="M5.8 15.2c1.8-2.6 6.6-2.6 8.4 0"
        fill="none"
        stroke={INK}
        strokeLinecap="round"
        strokeWidth="1.3"
      />
    </>
  ),
  ":)": (
    <>
      {EYES}
      <path
        d="M5 11.8c1.8 3.9 8.2 3.9 10 0"
        fill="none"
        stroke={INK}
        strokeLinecap="round"
        strokeWidth="1.3"
      />
    </>
  ),
  ":D": (
    <>
      {EYES}
      <path d="M4.6 11.2h10.8c-.4 3.4-2.6 5.4-5.4 5.4s-5-2-5.4-5.4z" fill={INK} />
      <path d="M5.3 11.7h9.4l-.4 1.5H5.7z" fill="#fff" />
    </>
  ),
  ":O": (
    <>
      {EYES}
      <ellipse cx="10" cy="14" rx="2.1" ry="2.7" fill={INK} />
    </>
  ),
  ":P": (
    <>
      {EYES}
      <path d="M5 11.6c2 2.6 8 2.6 10 0" fill="none" stroke={INK} strokeWidth="1.3" />
      <path d="M9.6 13.4h4v2.4a2 2 0 0 1-4 0z" fill="#f2495c" stroke="#9c1f33" strokeWidth=".6" />
    </>
  ),
  ";)": (
    <>
      <ellipse cx="7" cy="8" rx="1.3" ry="2.1" fill={INK} />
      <path d="M11.2 8.6c.8-1.2 2.8-1.2 3.6 0" fill="none" stroke={INK} strokeWidth="1.3" />
      <path
        d="M5 11.8c1.8 3.9 8.2 3.9 10 0"
        fill="none"
        stroke={INK}
        strokeLinecap="round"
        strokeWidth="1.3"
      />
    </>
  ),
  "<3": null,
} satisfies Record<string, ReactNode>;

export type EmoticonCode = keyof typeof FACES;

export const EMOTICONS: readonly { code: EmoticonCode; label: string }[] = [
  { code: ":)", label: "Smile" },
  { code: ":D", label: "Big grin" },
  { code: ":P", label: "Tongue out" },
  { code: ";)", label: "Wink" },
  { code: ":(", label: "Sad" },
  { code: ":O", label: "Surprised" },
  { code: "(H)", label: "Cool" },
  { code: "<3", label: "Heart" },
];

export interface EmoticonProps {
  /** Text shortcut the picture stands for. */
  code: EmoticonCode;
}

export const Emoticon = ({
  code,
  className,
  ...props
}: EmoticonProps & Omit<ComponentProps<"svg">, keyof EmoticonProps>) => {
  const id = useId();
  const isHeart = code === "<3";

  return (
    <svg
      data-slot="emoticon"
      role="img"
      aria-label={EMOTICONS.find((emoticon) => emoticon.code === code)?.label}
      viewBox="0 0 20 20"
      className={cn("inline-block size-[1.45em] shrink-0 align-[-0.35em]", className)}
      {...props}
    >
      <defs>
        <radialGradient id={id} cx="38%" cy="28%" r="78%">
          <stop offset="0" stopColor={isHeart ? "#ffb3b8" : "#fffbc4"} />
          <stop offset="0.5" stopColor={isHeart ? "#f0414f" : "#ffd83a"} />
          <stop offset="1" stopColor={isHeart ? "#a30f27" : "#e88e00"} />
        </radialGradient>
      </defs>
      {isHeart ? (
        <path
          d="M10 18C4 13.6 1.2 10.4 1.2 6.9 1.2 4.1 3.2 2.2 5.7 2.200c1.8 0 3.4 1 4.3 2.7.9-1.7 2.5-2.7 4.3-2.7 2.5 0 4.5 1.9 4.5 4.7 0 3.5-2.8 6.7-8.8 11.100z"
          fill={`url(#${id})`}
          stroke="#7c0a1c"
          strokeWidth=".7"
        />
      ) : (
        <>
          <circle cx="10" cy="10" r="9.2" fill={`url(#${id})`} stroke="#9a5b00" strokeWidth=".8" />
          {FACES[code]}
        </>
      )}
      <ellipse
        cx={isHeart ? 6 : 8.4}
        cy={isHeart ? 5.2 : 3.9}
        rx={isHeart ? 2 : 4.2}
        ry={isHeart ? 1.3 : 1.7}
        fill="#fff"
        opacity=".55"
      />
    </svg>
  );
};

const CODE_PATTERN = /:\)|:D|:P|;\)|:\(|:O|\(H\)|<3/gu;

const parseMessage = (text: string) => {
  const parts: { at: number; code?: EmoticonCode; text: string }[] = [];
  let end = 0;

  for (const { 0: match, index } of text.matchAll(CODE_PATTERN)) {
    const code = EMOTICONS.find((emoticon) => emoticon.code === match)?.code;
    parts.push({ at: end, text: text.slice(end, index) }, { at: index, code, text: match });
    end = index + match.length;
  }

  return [...parts, { at: end, text: text.slice(end) }].filter((part) => part.text !== "");
};

export const MessageText = ({ children }: { children: string }) =>
  parseMessage(children).map((part) =>
    part.code === undefined ? part.text : <Emoticon key={part.at} code={part.code} />,
  );
