type Point = readonly [x: number, y: number];

const OUTLINES: readonly (readonly Point[])[] = [
  [
    [217, 342.015],
    [289.932, 299.978],
    [289.932, 641.94],
    [347.068, 674.877],
    [347.068, 267.035],
    [420, 225],
    [420, 801],
    [217, 683.988],
  ],
  [
    [513.5, 171],
    [550, 192.025],
    [550, 833.972],
    [513.5, 855],
    [477, 833.972],
    [477, 192.025],
  ],
  [
    [607, 225],
    [809.996, 342.168],
    [809.993, 534.035],
    [737.064, 576.072],
    [737.064, 384.064],
    [679.929, 351.133],
    [679.929, 674.875],
    [810, 599.894],
    [809.996, 683.986],
    [607, 801],
  ],
];

const VIEW = { height: 560, width: 3600, x: 513.5 - 1800, y: 140 } as const;

const edgesOf = (outline: readonly Point[]) =>
  outline.map((from, index) => [from, outline[(index + 1) % outline.length] ?? from] as const);

const guides = () => {
  const lines = new Map<string, readonly [Point, Point]>();
  const left = VIEW.x;
  const right = VIEW.x + VIEW.width;

  for (const [[x1, y1], [x2, y2]] of OUTLINES.flatMap(edgesOf)) {
    if (Math.abs(x2 - x1) < 1) {
      lines.set(`x${Math.round(x1)}`, [
        [x1, VIEW.y],
        [x1, VIEW.y + VIEW.height],
      ]);
      continue;
    }

    const slope = (y2 - y1) / (x2 - x1);
    const intercept = y1 - slope * x1;

    lines.set(`${Math.sign(slope)}:${Math.round(intercept)}`, [
      [left, slope * left + intercept],
      [right, slope * right + intercept],
    ]);
  }

  return [...lines.values()];
};

const GUIDES = guides();

const pathOf = (outline: readonly Point[]) => `M${outline.map(([x, y]) => `${x},${y}`).join("L")}Z`;

const MARKER = 7;

/** The UICapsule mark as a drafting sheet under the footer: outline, vertices and construction lines, cut off by the page's bottom edge. */
export const FooterMark = () => (
  <div
    aria-hidden="true"
    data-draw-skip
    className="text-muted-foreground pointer-events-none relative h-52 overflow-hidden select-none lg:h-96"
  >
    <svg
      className="absolute inset-0 size-full"
      viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.width} ${VIEW.height}`}
      preserveAspectRatio="xMidYMin slice"
      fill="none"
    >
      <defs>
        <radialGradient
          id="footer-mark-fade"
          gradientUnits="userSpaceOnUse"
          cx="513.5"
          cy="520"
          r="1000"
        >
          <stop offset="0" stopColor="white" />
          <stop offset="1" stopColor="black" />
        </radialGradient>
        <mask id="footer-mark-guides" maskUnits="userSpaceOnUse" {...VIEW}>
          <rect {...VIEW} fill="url(#footer-mark-fade)" />
        </mask>
      </defs>
      <g mask="url(#footer-mark-guides)" stroke="var(--rule)" strokeWidth="1">
        {GUIDES.map(([[x1, y1], [x2, y2]]) => (
          <line
            key={`${x1},${y1},${x2},${y2}`}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </g>
      <g stroke="currentColor" strokeWidth="1" strokeLinejoin="round">
        {OUTLINES.map((outline) => (
          <path
            key={pathOf(outline)}
            d={pathOf(outline)}
            fill="var(--background)"
            vectorEffect="non-scaling-stroke"
          />
        ))}
        {OUTLINES.flat().map(([x, y]) => (
          <rect
            key={`${x},${y}`}
            x={x - MARKER / 2}
            y={y - MARKER / 2}
            width={MARKER}
            height={MARKER}
            fill="var(--background)"
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </g>
    </svg>
  </div>
);
