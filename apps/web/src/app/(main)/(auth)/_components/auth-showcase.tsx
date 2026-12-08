import type { ReactNode } from "react";

const ink = "stroke-foreground";

const halo = {
  paintOrder: "stroke",
  stroke: "var(--background)",
  strokeLinejoin: "round",
  strokeWidth: 3,
} as const;

const Note = ({
  anchor = "middle",
  children,
  muted = false,
  x,
  y,
}: {
  anchor?: "start" | "middle" | "end";
  children: string;
  muted?: boolean;
  x: number;
  y: number;
}) => (
  <text
    x={x}
    y={y}
    textAnchor={anchor}
    className={muted ? "fill-muted-foreground" : "fill-foreground"}
    fontSize={muted ? 6 : 7.5}
    letterSpacing="0.06em"
    style={halo}
  >
    {children}
  </text>
);

const Arrow = ({ angle, x, y }: { angle: number; x: number; y: number }) => (
  <path
    d="M0 0 L-5 -1.7 L-5 1.7 Z"
    className="fill-foreground"
    transform={`translate(${x} ${y}) rotate(${angle})`}
  />
);

const DimH = ({
  below = false,
  label,
  x1,
  x2,
  y,
}: {
  below?: boolean;
  label: string;
  x1: number;
  x2: number;
  y: number;
}) => (
  <g>
    <line x1={x1} y1={y - 4} x2={x1} y2={y + 4} className={ink} strokeWidth={0.7} />
    <line x1={x2} y1={y - 4} x2={x2} y2={y + 4} className={ink} strokeWidth={0.7} />
    <line x1={x1} y1={y} x2={x2} y2={y} className={ink} strokeWidth={0.8} />
    <Arrow x={x1} y={y} angle={180} />
    <Arrow x={x2} y={y} angle={0} />
    <Note x={(x1 + x2) / 2} y={below ? y + 10 : y - 3.5}>
      {label}
    </Note>
  </g>
);

const DimV = ({
  label,
  side = "left",
  x,
  y1,
  y2,
}: {
  label: string;
  side?: "left" | "right";
  x: number;
  y1: number;
  y2: number;
}) => (
  <g>
    <line x1={x - 4} y1={y1} x2={x + 4} y2={y1} className={ink} strokeWidth={0.7} />
    <line x1={x - 4} y1={y2} x2={x + 4} y2={y2} className={ink} strokeWidth={0.7} />
    <line x1={x} y1={y1} x2={x} y2={y2} className={ink} strokeWidth={0.8} />
    <Arrow x={x} y={y1} angle={-90} />
    <Arrow x={x} y={y2} angle={90} />
    <Note
      x={side === "left" ? x - 5 : x + 5}
      y={(y1 + y2) / 2 + 2.5}
      anchor={side === "left" ? "end" : "start"}
    >
      {label}
    </Note>
  </g>
);

const Callout = ({
  label,
  px,
  py,
  x,
  y,
}: {
  label: string;
  px: number;
  py: number;
  x: number;
  y: number;
}) => {
  const right = x >= px;

  return (
    <g>
      <circle cx={px} cy={py} r={1.4} className="fill-foreground" />
      <polyline
        points={`${px},${py} ${x},${y} ${x + (right ? 8 : -8)},${y}`}
        className={ink}
        strokeWidth={0.8}
        fill="none"
      />
      <Note x={x + (right ? 10 : -10)} y={y + 2.5} anchor={right ? "start" : "end"}>
        {label}
      </Note>
    </g>
  );
};

const Slot = ({
  h,
  label,
  w,
  x,
  y,
}: {
  h: number;
  label?: string;
  w: number;
  x: number;
  y: number;
}) => (
  <g>
    <rect
      x={x}
      y={y}
      width={w}
      height={h}
      rx={2}
      className="stroke-muted-foreground"
      strokeWidth={0.7}
      strokeDasharray="3 2"
      fill="none"
    />
    {label === undefined ? null : (
      <Note x={x + w / 2} y={y + h / 2 + 2} muted>
        {label}
      </Note>
    )}
  </g>
);

const objectProps = {
  className: "fill-background stroke-foreground",
  strokeLinejoin: "round",
  strokeWidth: 1.5,
} as const;

const wellProps = {
  className: "fill-muted stroke-foreground",
  strokeWidth: 0.9,
} as const;

const centerLine = {
  className: "stroke-muted-foreground",
  strokeDasharray: "9 2 2 2",
  strokeWidth: 0.6,
} as const;

const Toggle = () => (
  <>
    <rect x={70} y={62} width={100} height={46} rx={23} {...wellProps} />
    <circle cx={147} cy={85} r={18} {...objectProps} />
    <DimH x1={70} x2={170} y={46} label="W1" />
    <DimV x={56} y1={62} y2={108} label="Z1" />
    <Callout px={160} py={98} x={186} y={128} label="R4 = Z1 ÷ 2" />
    <DimH x1={129} x2={165} y={124} label="K1" below />
  </>
);

const Button = () => (
  <>
    <rect x={50} y={66} width={140} height={38} rx={19} {...objectProps} />
    <line x1={152} y1={66} x2={152} y2={104} className={ink} strokeWidth={0.9} />
    <Slot x={64} y={77} w={76} h={16} label="LABEL · HUG" />
    <path d="M165 81 L171 88 L177 81" className={ink} strokeWidth={1.2} fill="none" />
    <DimH x1={50} x2={64} y={50} label="S9" />
    <DimH x1={64} x2={140} y={50} label="HUG" />
    <DimH x1={152} x2={190} y={120} label="W · FIXED" below />
    <DimV x={206} y1={66} y2={104} label="H1" side="right" />
  </>
);

const Slider = () => (
  <>
    <rect x={95} y={30} width={50} height={110} rx={16} {...wellProps} />
    <path d="M95 84 H145 V124 A16 16 0 0 1 129 140 H111 A16 16 0 0 1 95 124 Z" {...objectProps} />
    <line x1={120} y1={22} x2={120} y2={148} {...centerLine} />
    <DimV x={80} y1={30} y2={140} label="H · FILL" />
    <DimV x={160} y1={84} y2={140} label="VALUE" side="right" />
    <DimH x1={95} x2={145} y={156} label="W1" below />
    <Callout px={140} py={35} x={168} y={30} label="R2" />
  </>
);

const Card = () => (
  <>
    <rect x={44} y={36} width={152} height={100} rx={12} {...objectProps} />
    <rect x={51} y={44} width={11} height={11} className={ink} strokeWidth={0.9} fill="none" />
    <path d="M51 44 L62 55 M62 44 L51 55" className={ink} strokeWidth={0.7} />
    <Slot x={68} y={44} w={86} h={11} label="TITLE SLOT · FLEX" />
    <rect x={160} y={44} width={28} height={11} rx={5.5} {...wellProps} />
    <rect x={51} y={62} width={138} height={38} rx={6} {...wellProps} />
    <Slot x={58} y={70} w={124} h={22} label="CONTENT SLOT · FILL" />
    <Slot x={51} y={110} w={70} h={14} label="META · FLEX" />
    <rect x={150} y={108} width={39} height={18} rx={9} {...wellProps} />
    <DimH x1={44} x2={196} y={22} label="W · FILL" />
    <DimV x={30} y1={36} y2={62} label="H1" />
    <DimV x={30} y1={100} y2={136} label="H2" />
    <DimH x1={44} x2={51} y={150} label="S1" below />
    <Callout px={192} py={40} x={208} y={28} label="R1" />
  </>
);

const Dial = () => (
  <>
    <circle cx={120} cy={88} r={50} {...objectProps} />
    <path d="M85 123 A50 50 0 1 1 155 123" className={ink} strokeWidth={4} fill="none" />
    <circle cx={120} cy={88} r={30} {...wellProps} />
    <line x1={60} y1={88} x2={180} y2={88} {...centerLine} />
    <line x1={120} y1={28} x2={120} y2={148} {...centerLine} />
    <DimH x1={70} x2={170} y={22} label="Ø D1" />
    <Callout px={141} py={109} x={176} y={140} label="R3 = D1 ÷ 2 − S4" />
    <Note x={120} y={91} muted>
      VALUE SLOT
    </Note>
  </>
);

const Island = () => (
  <>
    <rect x={56} y={64} width={128} height={36} rx={18} className="fill-foreground" />
    <circle cx={74} cy={82} r={9} className="fill-background" />
    <rect x={90} y={77} width={66} height={10} rx={2} className="fill-background/30" />
    <circle cx={170} cy={82} r={3.5} className="fill-primary" />
    <DimH x1={56} x2={184} y={48} label="W · HUG" />
    <DimV x={42} y1={64} y2={100} label="H1" />
    <DimH x1={56} x2={83} y={116} label="P1" below />
    <Callout px={180} py={96} x={196} y={126} label="R = H1 ÷ 2" />
  </>
);

const Segmented = () => (
  <>
    <rect x={40} y={68} width={160} height={32} rx={16} {...objectProps} />
    <rect x={45} y={73} width={50} height={22} rx={11} {...wellProps} />
    <Slot x={51} y={78} w={38} h={12} label="SEG" />
    <Slot x={101} y={78} w={38} h={12} label="SEG" />
    <Slot x={151} y={78} w={38} h={12} label="SEG" />
    <DimV x={26} y1={68} y2={100} label="H4" />
    <DimH x1={40} x2={45} y={116} label="S6" below />
    <DimH x1={95} x2={200} y={52} label="FILL ÷ N" />
    <Callout px={48} py={77} x={66} y={128} label="R2 = R1 − S6" />
  </>
);

const Picker = () => (
  <>
    {[34, 56, 100, 122].map((y) => (
      <Slot key={y} x={74} y={y} w={92} h={14} label="ROW SLOT" />
    ))}
    <rect x={64} y={74} width={112} height={22} rx={6} {...wellProps} />
    <Slot x={74} y={78} w={92} h={14} label="VALUE · CENTER" />
    <DimV x={50} y1={74} y2={96} label="H1" />
    <DimV x={190} y1={34} y2={136} label="5 × H2" side="right" />
    <DimH x1={64} x2={176} y={154} label="W · FILL" below />
  </>
);

const Loaders = () => (
  <>
    {[0, 1, 2].flatMap((row) =>
      [0, 1, 2].map((column) => (
        <rect
          key={`${row}-${column}`}
          x={87 + column * 24}
          y={50 + row * 24}
          width={18}
          height={18}
          rx={3}
          {...((row + column) % 2 === 0 ? objectProps : wellProps)}
        />
      )),
    )}
    <DimH x1={87} x2={105} y={36} label="C1" />
    <DimH x1={105} x2={111} y={130} label="G1" below />
    <DimV x={170} y1={50} y2={116} label="3C1 + 2G1" side="right" />
    <Callout px={89} py={52} x={62} y={40} label="R1" />
  </>
);

const Unlock = () => (
  <>
    <polyline points="80,48 120,88 160,88 160,128" className={ink} strokeWidth={2.5} fill="none" />
    {[48, 88, 128].flatMap((y) =>
      [80, 120, 160].map((x) => (
        <circle
          key={`${x}-${y}`}
          cx={x}
          cy={y}
          r={7}
          {...(["80,48", "120,88", "160,88", "160,128"].includes(`${x},${y}`)
            ? objectProps
            : wellProps)}
        />
      )),
    )}
    <DimH x1={80} x2={120} y={30} label="G1" />
    <DimV x={186} y1={48} y2={88} label="G1" side="right" />
    <Callout px={75} py={133} x={56} y={150} label="Ø N1" />
  </>
);

const Chart = () => (
  <>
    <line x1={44} y1={130} x2={204} y2={130} className={ink} strokeWidth={1.2} />
    <line x1={44} y1={40} x2={44} y2={130} className={ink} strokeWidth={1.2} />
    <polyline
      points="44,112 66,104 86,108 108,86 128,92 150,68 170,74 190,52 204,58"
      className={ink}
      strokeWidth={1.6}
      fill="none"
    />
    <line x1={190} y1={52} x2={190} y2={130} {...centerLine} />
    <circle cx={190} cy={52} r={3.5} {...objectProps} />
    <Slot x={56} y={40} w={60} h={12} label="VALUE · HUG" />
    <DimH x1={44} x2={204} y={146} label="W · FILL" below />
    <DimV x={30} y1={52} y2={130} label="H · PLOT" />
  </>
);

const Radar = () => (
  <>
    {[56, 38, 20].map((radius) => (
      <circle key={radius} cx={120} cy={88} r={radius} {...objectProps} strokeWidth={1} />
    ))}
    <line x1={56} y1={88} x2={184} y2={88} {...centerLine} />
    <line x1={120} y1={24} x2={120} y2={152} {...centerLine} />
    <circle cx={120} cy={88} r={6} className="fill-foreground" />
    <circle cx={158} cy={52} r={9} {...wellProps} />
    <circle cx={82} cy={128} r={9} {...wellProps} />
    <Callout px={159} py={128} x={186} y={146} label="R3" />
    <Callout px={147} py={74} x={190} y={68} label="R2" />
    <Callout px={104} py={78} x={60} y={42} label="R1" />
  </>
);

const Filmstrip = () => (
  <>
    <rect x={50} y={30} width={140} height={78} rx={8} {...objectProps} />
    <Slot x={58} y={38} w={124} h={62} label="MEDIA SLOT · 16:9" />
    {[0, 1, 2, 3, 4, 5].map((index) => (
      <rect key={index} x={50 + index * 24} y={118} width={20} height={20} rx={2} {...wellProps} />
    ))}
    <line x1={110} y1={113} x2={110} y2={143} className={ink} strokeWidth={2} />
    <DimH x1={50} x2={70} y={154} label="F1" below />
    <DimV x={206} y1={30} y2={108} label="W ÷ 16 × 9" side="right" />
    <Callout px={186} py={34} x={208} y={22} label="R1" />
  </>
);

const drawings: { art: ReactNode; slug: string }[] = [
  { art: <Card />, slug: "card-stack" },
  { art: <Toggle />, slug: "light-dark-toggle" },
  { art: <Dial />, slug: "tesla-climate" },
  { art: <Button />, slug: "split-button" },
  { art: <Island />, slug: "dynamic-island" },
  { art: <Slider />, slug: "ios-volume-slider" },
  { art: <Segmented />, slug: "effort-picker" },
  { art: <Radar />, slug: "airdrop-radar" },
  { art: <Picker />, slug: "drum-picker" },
  { art: <Chart />, slug: "line-chart" },
  { art: <Unlock />, slug: "pattern-unlock" },
  { art: <Loaders />, slug: "loaders" },
  { art: <Filmstrip />, slug: "seek-filmstrip" },
];

const COLUMNS = 7;
const PER_COLUMN = 5;

const Sheet = ({ art, index, slug }: { art: ReactNode; index: number; slug: string }) => (
  <div className="bg-background border-foreground/70 flex w-72 flex-col overflow-hidden rounded-2xl border-[1.5px] font-mono uppercase">
    <svg viewBox="0 0 240 170" className="w-full" fill="none">
      {art}
    </svg>
    <p className="pb-3 text-center text-[10px] tracking-[0.12em]">{slug} · plan</p>
    <div className="border-foreground/70 grid grid-cols-[1fr_auto] border-t text-[7px] tracking-[0.1em]">
      <div className="flex flex-col gap-0.5 px-3 py-2">
        <span className="text-muted-foreground">Dwg no.</span>
        <span className="text-[9px]">UI-{String(index + 1).padStart(3, "0")}</span>
      </div>
      <div className="border-foreground/70 flex flex-col gap-0.5 border-l px-3 py-2">
        <span className="text-muted-foreground">Scale</span>
        <span className="text-[9px]">1:1 unless noted</span>
      </div>
    </div>
  </div>
);

/** Spec drawings of gallery components on a tilted wall, beside the auth form on wide screens. */
export const AuthShowcase = () => (
  <div
    aria-hidden="true"
    className="bg-muted/40 relative hidden overflow-hidden border-l select-none lg:block"
  >
    <div className="absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 scale-[0.72] rotate-[32deg] gap-6">
      {Array.from({ length: COLUMNS }, (_, column) => (
        <div
          key={column}
          className="flex flex-col gap-6"
          style={{ transform: `translateY(${(column % 2) * -150}px)` }}
        >
          {Array.from({ length: PER_COLUMN }, (_cell, row) => {
            const index = (column * 5 + row * 3) % drawings.length;
            const entry = drawings[index];

            return entry === undefined ? null : <Sheet key={row} index={index} {...entry} />;
          })}
        </div>
      ))}
    </div>
  </div>
);
