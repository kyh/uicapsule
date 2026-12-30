import type { ReactNode } from "react";

import type { SceneLayer } from "./scene";

const World = ({ children }: { children: ReactNode }) => (
  <svg
    className="absolute inset-0 size-full"
    preserveAspectRatio="xMidYMid slice"
    viewBox="0 0 1600 1000"
  >
    {children}
  </svg>
);

const Sky = () => (
  <World>
    <defs>
      <linearGradient id="camera-keypad-sky" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0.1" stopColor="#8fb0bd" />
        <stop offset="0.42" stopColor="#dcdcd2" />
        <stop offset="0.58" stopColor="#f6dcc4" />
      </linearGradient>
    </defs>
    <rect width="1600" height="1000" fill="url(#camera-keypad-sky)" />
    <circle cx="1010" cy="428" r="46" fill="#f98a63" />
    <g fill="#fff" opacity="0.62">
      <path d="M452 372h178a15 15 0 0 0 0-30h-34a24 24 0 0 0-46-10 34 34 0 0 0-60 10h-38a15 15 0 0 0 0 30z" />
      <path d="M1040 330h138a12 12 0 0 0 0-24h-26a22 22 0 0 0-42-8 18 18 0 0 0-30 8h-40a12 12 0 0 0 0 24z" />
      <path d="M240 520h120a10 10 0 0 0 0-20h-22a20 20 0 0 0-38-6 16 16 0 0 0-26 6h-34a10 10 0 0 0 0 20z" />
      <path d="M700 210h170a13 13 0 0 0 0-26h-40a26 26 0 0 0-50-8 20 20 0 0 0-34 8h-46a13 13 0 0 0 0 26z" />
      <path d="M1290 470h130a11 11 0 0 0 0-22h-30a20 20 0 0 0-38-6 16 16 0 0 0-28 6h-34a11 11 0 0 0 0 22z" />
    </g>
  </World>
);

const Hills = () => (
  <World>
    <path
      d="M0 540C90 500 150 452 250 470s150 60 240 40 120-70 210-66 130 62 230 58 140-58 230-52 130 60 220 50 130-50 220-20v300H0z"
      fill="#b3c0c2"
    />
    <path
      d="M0 566c120-34 200-20 300-8s170-40 270-34 160 44 280 34 170-46 280-32 180 40 280 20 130-20 190-6v320H0z"
      fill="#94a8ad"
    />
  </World>
);

const WAVES = [
  { id: "a", x: 930, y: 598, width: 150 },
  { id: "b", x: 968, y: 616, width: 92 },
  { id: "c", x: 944, y: 636, width: 130 },
  { id: "d", x: 982, y: 658, width: 58 },
  { id: "e", x: 300, y: 610, width: 70 },
  { id: "f", x: 1230, y: 624, width: 96 },
  { id: "g", x: 1160, y: 668, width: 60 },
  { id: "h", x: 420, y: 650, width: 84 },
] as const;

const Sea = () => (
  <World>
    <defs>
      <linearGradient id="camera-keypad-sea" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0" stopColor="#a9c0c2" />
        <stop offset="0.5" stopColor="#5f8490" />
      </linearGradient>
    </defs>
    <rect y="582" width="1600" height="418" fill="url(#camera-keypad-sea)" />
    {WAVES.map(({ id, x, y, width }) => (
      <rect
        key={id}
        x={x}
        y={y}
        width={width}
        height="4"
        rx="2"
        fill={x > 900 && x < 1000 ? "#f9b698" : "#d5e2e1"}
        opacity="0.8"
      />
    ))}
    <g>
      <path d="M1112 606h76l-12 18h-52z" fill="#2f4148" />
      <path d="M1148 600V518c26 22 38 50 40 82z" fill="#fffaf2" />
      <path d="M1142 600V530c-18 20-28 44-30 70z" fill="#ead9c6" />
      <path d="M1118 632h64" stroke="#d5e2e1" strokeLinecap="round" strokeWidth="4" opacity="0.7" />
    </g>
  </World>
);

const Headland = () => (
  <World>
    <path
      d="M-200 560c140-40 260-34 380-22s230 4 330-6 190-6 250 30 92 60 130 102 88 60 140 86v300H-200z"
      fill="#4f6b63"
    />
    <path
      d="M722 541c36 2 62 8 92 21 60 26 100 62 138 104s88 60 140 86v300H700c70-120 84-190 60-270-20-66-90-120-110-160-14-30 20-60 72-81z"
      fill="#415a54"
    />
    <path
      d="M-200 620c200-50 360-20 520-30s250-30 330-10c-120 6-220 40-360 44s-300 6-490 40z"
      fill="#64807280"
    />
    <g>
      <path d="M676 540l10-176h48l10 176z" fill="#fdf8f0" />
      <path d="M714 540l-2-176h22l10 176z" fill="#ded5c9" />
      <path d="M680.500 460l2.800-48h53.400l2.800 48z" fill="#e2553a" />
      <path d="M711.500 460l-1-48h26.200l2.800 48z" fill="#bd4029" />
      <path d="M676.300 534l2-36h63.400l2 36z" fill="#e2553a" />
      <path d="M714 534l-.6-36h28.300l2 36z" fill="#bd4029" />
      <rect x="678" y="356" width="64" height="9" rx="2" fill="#2f4148" />
      <rect x="692" y="326" width="36" height="30" fill="#ffd98a" />
      <path d="M704 326v30M716 326v30" stroke="#2f4148" strokeWidth="3" />
      <path d="M686 327h48l-24-24z" fill="#e2553a" />
      <rect x="708" y="292" width="4" height="13" rx="2" fill="#2f4148" />
      <rect x="703" y="380" width="14" height="18" rx="7" fill="#2f4148" />
      <rect x="703" y="470" width="14" height="18" rx="7" fill="#2f4148" />
    </g>
    <g>
      <path d="M588 502h84v44h-84z" fill="#f5ede2" />
      <path d="M580 504l22-28h60l18 28z" fill="#45575c" />
      <rect x="602" y="514" width="14" height="14" fill="#ffd98a" />
      <rect x="634" y="514" width="16" height="32" fill="#45575c" />
    </g>
    <path
      d="M560 546h-120M546 532v18M520 532v18M494 533v18M468 534v18M442 535v18"
      stroke="#f5ede2"
      strokeWidth="4"
      strokeLinecap="round"
      opacity="0.85"
    />
  </World>
);

interface PoppyProps {
  lean: number;
  size: number;
  x: number;
  y: number;
}

const POPPIES = [
  { id: "p1", lean: -10, size: 1.05, x: 548, y: 640 },
  { id: "p2", lean: 8, size: 1.35, x: 1052, y: 606 },
  { id: "p3", lean: -4, size: 0.85, x: 1140, y: 690 },
  { id: "p4", lean: 12, size: 0.8, x: 470, y: 706 },
  { id: "p5", lean: 5, size: 0.75, x: 660, y: 722 },
  { id: "p6", lean: -8, size: 1.1, x: 1290, y: 640 },
  { id: "p7", lean: 6, size: 1.2, x: 300, y: 650 },
  { id: "p8", lean: -5, size: 0.7, x: 930, y: 728 },
] as const;

const Poppy = ({ lean, size, x, y }: PoppyProps) => (
  <g transform={`translate(${String(x)} ${String(y)}) scale(${String(size)})`}>
    <path
      d={`M0 10C${String(lean)} 120 ${String(-lean * 2)} 260 ${String(lean)} 460`}
      fill="none"
      stroke="#3f5a3c"
      strokeWidth="6"
    />
    <g transform={`rotate(${String(lean * 1.6)})`}>
      <path
        d="M-58-10c-10-44 24-66 58-52 34-14 68 8 58 52-8 30-40 40-58 34-18 6-50-4-58-34z"
        fill="#c93a24"
      />
      <path
        d="M-62-14C-54-46-22-52 0-30 22-52 54-46 62-14 60 22 26 38 0 26-26 38-60 22-62-14z"
        fill="#ee5a3a"
      />
      <path
        d="M0-30c18-18 44-18 56 4C40-12 20-8 0-30zM0-30c-18-18-44-18-56 4C-40-12-20-8 0-30z"
        fill="#f77d5c"
      />
      <ellipse cx="0" cy="-8" rx="13" ry="11" fill="#2b2626" />
      <path
        d="M-20-10l7 2M20-10l-7 2M-14-24l6 8M14-24l-6 8M0-28v9M-14 6l6-6M14 6l-6-6"
        stroke="#2b2626"
        strokeLinecap="round"
        strokeWidth="3"
      />
    </g>
  </g>
);

const BLADES = Array.from({ length: 64 }, (_, index) => {
  const x = index * 26 - 20;
  const lean = Math.sin(index * 2.3) * 46;
  const top = 770 + Math.sin(index * 1.7) * 44 + Math.cos(index * 0.6) * 26;

  return {
    d: `M${String(x)} 1100Q${String(x + lean * 0.2)} ${String(top + 120)} ${(x + lean).toFixed(1)} ${top.toFixed(1)}Q${String(x + 18 + lean * 0.3)} ${String(top + 130)} ${String(x + 20)} 1100z`,
    fill: index % 3 === 0 ? "#5f7d4f" : "#456341",
    id: index,
  };
});

const Meadow = () => (
  <World>
    {BLADES.map(({ d, fill, id }) => (
      <path key={id} d={d} fill={fill} />
    ))}
    {POPPIES.map(({ id, lean, size, x, y }) => (
      <Poppy key={id} lean={lean} size={size} x={x} y={y} />
    ))}
  </World>
);

export const COAST_SCENE: readonly SceneLayer[] = [
  { content: <Sky />, depth: 1, id: "sky", parallax: 0.5 },
  { content: <Hills />, depth: 0.95, id: "hills", parallax: 0.6 },
  { content: <Sea />, depth: 0.8, id: "sea", parallax: 0.74 },
  { content: <Headland />, depth: 0.5, id: "headland", parallax: 0.88 },
  { content: <Meadow />, depth: 0.05, id: "meadow", parallax: 1.2 },
];
