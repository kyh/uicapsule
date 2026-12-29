import type { ComponentProps } from "react";
import { cn } from "cn";

interface PixelArt {
  palette: Readonly<Record<string, string>>;
  rows: readonly string[];
}

const GRID = 24;

const tracePixels = ({ palette, rows }: PixelArt) => {
  const runs = new Map(Object.values(palette).map((color) => [color, ""]));

  for (const [y, row] of rows.entries()) {
    for (const { 0: run, index } of row.matchAll(/(?<pixel>.)\k<pixel>*/gu)) {
      const color = palette[run.charAt(0)];

      if (color !== undefined) {
        runs.set(color, `${runs.get(color) ?? ""}M${index} ${y}h${run.length}v1h-${run.length}z`);
      }
    }
  }

  return [...runs].map(([color, path]) => ({ color, path }));
};

const ART = {
  goldfish: tracePixels({
    palette: {
      O: "#e5621a",
      Q: "#c49f5c",
      a: "#a6e3f7",
      b: "#4fb4e3",
      c: "#1f6fb8",
      g: "#2f9e52",
      k: "#1b1e33",
      o: "#ff9a2e",
      q: "#e8cf96",
      w: "#ffffff",
      y: "#ffd166",
    },
    rows: [
      "aaaaaaaaaaaaaaaaaaaaaaaa",
      "aaaaawaaaaaaaaaaaaaaaaaa",
      "aabaaabaaabaaabaaabaaaba",
      "aaaaaaaaaaaaaaaaaaaaaaaa",
      "bawwbabababababababababa",
      "abwwababaOOOObababababab",
      "babababaOOOOOObababaOaba",
      "ababababoOOOOoababaOObab",
      "bbbwbbooooOOoooobbOOObbb",
      "ababaowwwooooooooOOOObab",
      "bbbbbokkwooooooooOOObbbb",
      "abbbaokkwyyOOOoooOObbbbb",
      "bbbbkoyyOyOOOOOyoOOOObbb",
      "bbbbbkyyOyyOOOyyoOOOObbb",
      "bbcbbbyyOyyyyyyybbOOOgcb",
      "bbbbbgbbOyyyyybbbbbOObbb",
      "cbcbgbcbcbcbcbcbcbcbObcb",
      "bcbgbcbcbcbcbcbcbcbcbgbc",
      "cbcbgbcbcbcbcbcbcbcbgbcb",
      "bcbgbcbcbcbcbcbcbcbcbgbc",
      "ccqcgccqqccccccqccccgqcc",
      "qqqqqQqqqqqqqqqqqQqqqqqq",
      "qQqqqqqqqqqqqQqqqqqqqQqq",
      "qqqqqqqqqQqqqqqqqqqqqqqq",
    ],
  }),
  guitar: tracePixels({
    palette: {
      N: "#4d2c14",
      R: "#ab1f2a",
      W: "#ff9d9d",
      a: "#d6f27c",
      b: "#8fd14b",
      c: "#3a9a4b",
      k: "#26202b",
      n: "#7a4a24",
      r: "#e23b3b",
      w: "#ffffff",
    },
    rows: [
      "aaaabababababbbabbbbwbbb",
      "aaaaaaaaabababababwNNNNb",
      "aabababababababbbbbNNNNb",
      "aaaaaaababababababbNNNNw",
      "bababababbbabbbbbbbnnbwb",
      "aaaaababababababbbnwbbbb",
      "babababababbbbbbbnnbbbcb",
      "aaababababababbbnwbbbbbb",
      "bababbbabbbbbbbnnbbbcbcb",
      "ababababrbabbbnwbbbbbcbb",
      "babababrrrrrrrrbbbcbcbcb",
      "abababarrrrrrrbbbbbbbbbc",
      "bbbabbrrrrrrrrbbcbcbcbcb",
      "ababrrrrwkkrrrbbbcbbbcbc",
      "babrrrrwwwwkrrcbcbcbcbcc",
      "abrrWrwwwwkwrrbbbbbcbcbc",
      "bbrWWRRwwkwrrbcbcbcbcccc",
      "abrRRRRRkwrrbcbbbcbcbcbc",
      "bbrRRkRRRrrrcbcbcbcccbcc",
      "abbRRkkRrrrbbbbcbcbcbcbc",
      "bbbbRRRrrrcbcbcbcccccccc",
      "bbbbbbrrbcbbbcbcbcbcccbc",
      "bbbbbbcbcbcbcbcccbcccccc",
      "bbbbbbbbbbbcbcbcbcbcbccc",
    ],
  }),
  skater: tracePixels({
    palette: {
      R: "#b02a28",
      S: "#cc9474",
      a: "#8f86d8",
      b: "#7468c4",
      c: "#4c4aa0",
      h: "#2a1d1c",
      k: "#1b1e33",
      m: "#a34a4a",
      n: "#2b3050",
      r: "#e2493b",
      s: "#e8b795",
      w: "#ffffff",
    },
    rows: [
      "aaaabababababbbabbbbbbbb",
      "aaaaaaaaababababababbbbb",
      "aabababababrrabbbbbbbbbb",
      "aaaaaaabrrrwwrrRabbbbbbb",
      "babababrrrrrrrrRRbbbcbbb",
      "aaaaabrrrwrrrrrRRRbbbbbb",
      "bababarrrwrrrrrRRRbbbbcb",
      "aaabarrrrrrrrrrRRRRbbbbb",
      "bababRRRRRssssRRRRRbcbcb",
      "abababhhshhhhhhShhbbbcbb",
      "bababahhsssssssShhcbcbcb",
      "abababhhshhsshhShhbbbbbc",
      "bbbabbhhskwsswkShhcbcbcb",
      "abababhhsssssssShhbbbcbc",
      "babbbbhhsssSSssShhcbcbcc",
      "abababbhssssssmShbbcbcbc",
      "bbbbbbbbssmmmmsScbcbcccc",
      "ababbbbbbssssssbbcbcbcbc",
      "bbbbbbbbbbsssscbcbcccbcc",
      "abbbbbbbkksssskkbcbcbcbc",
      "bbbbcbkkknnnnnnkkkcccccc",
      "bbbbkkkkkkkkkkkkkkkkccbc",
      "bbbkkkkkkkkwwkkkkkkkkccc",
      "bbkkkkkkkkkwwkkkkkkkkkcc",
    ],
  }),
  starry: tracePixels({
    palette: {
      O: "#e08312",
      Y: "#ffee9c",
      a: "#161b4f",
      b: "#37307f",
      c: "#7a3f9c",
      k: "#3b2412",
      o: "#f7a823",
      p: "#ff9ed2",
      w: "#ffffff",
      y: "#ffd84d",
    },
    rows: [
      "aaaaaaaaaaaaaaaaaaaaaaaa",
      "aaaaaaaaaaaaaapaaaaaaaaa",
      "aabaaabaaabaaabaaabawaba",
      "aawaaaaaaaaooaaaaaaaaaaa",
      "babababababooabababababa",
      "abababababaoobababababab",
      "babapababaoYYObababababa",
      "abababababoYYOababababab",
      "bbbbbbbbbooYYOObbbbbbbbb",
      "abooooooooYYYyOOOOOOOOwb",
      "bbbooYYYYYYYYyyyyyyOObbb",
      "abbbooYYYYkYYkyyyyOOabbb",
      "bwbbbooYYYkYYkyyyOObbbbb",
      "bbbbbbbopYYYYyypObbbbbbb",
      "bbcbbbcooYkYYkyOObcbbbcb",
      "bbbbbbboYYYkkyyyObbbbbbb",
      "cbcbcbcoYYYYYyyyObcbcbcb",
      "bcbcbcboYYoooOyyOcbcbwbc",
      "cbcbcboooocbcbOOOOcbcbcb",
      "bcbcwcooocbcbcbOOObcbcbc",
      "ccccccoccccccccccOcpcccc",
      "bcbcbcbcbcbcbcbcbwbcbcbc",
      "ccccccccpccccccccccccccc",
      "bcccbcccbcccbcccbcccbccc",
    ],
  }),
  sunlit: tracePixels({
    palette: {
      H: "#b98338",
      M: "#b9504f",
      O: "#c48a18",
      S: "#d9a685",
      c: "#ee9d8c",
      d: "#4c5f49",
      h: "#e9bd68",
      k: "#3c2c2a",
      l: "#dfe6cf",
      m: "#93a583",
      o: "#eab32f",
      s: "#f3cfae",
      t: "#6d6a55",
      w: "#fff7dc",
      y: "#fbf6d8",
    },
    rows: [
      "mlttmlmlyymlmlmlllllltll",
      "lmttymlmlyymlmllllllltll",
      "mlttmymlmlyymlmlllllltll",
      "lmttlmymlHHHHHHlllttltll",
      "mmttmmmyhhhhhhhhllttmtll",
      "mmttlmlhhwwwhhhhhlttltll",
      "mmttmmhhwhhhhhhhhhttmtml",
      "mmttlmhhhhhhhhhhhhttltlm",
      "dmttmHhhhhhhhhhhhhHtmtml",
      "mmttmHHhhsssssshhHHtltlm",
      "dmttmHHhsssssssShHHtmtmm",
      "mmttmHhssHHssHHSShHtltlm",
      "dmttdHhsswksskwSShHtmtmm",
      "mdttmHhssskssksSShHtmtlm",
      "dmdmHHHHccssssccHHHHmmmm",
      "mdmdHhHHsswwwwsSHHhHmmmm",
      "dddddHHHHssMMssHHHHmdmmm",
      "ddmdmHhHHSssssSHHHHmmmmm",
      "ddddddHHHSSSSSSHHHdmdmdm",
      "ddddmddHoSSSSSSoHmmdmmmd",
      "ddddddoooOSSSSOooOdmdmdm",
      "ddddoooooooooooooOOOmdmd",
      "dddooooooooooooooOOOOmdd",
      "ddoooooooooooooooOOOOOmd",
    ],
  }),
  sunny: tracePixels({
    palette: {
      Y: "#fff0a0",
      a: "#ff9ec4",
      b: "#ff7f8f",
      c: "#f7566a",
      k: "#23243d",
      o: "#ff9d1c",
      w: "#9ad8ff",
      y: "#ffd23c",
    },
    rows: [
      "aaaaaaaaaaaoaaaaaaaaaaaa",
      "aaaaaaaaaaaoaaaaaaaaaaaa",
      "aabaaaoaaaboaabaaobaaaba",
      "aaaaaaooaaaoaaaaooaaaaaa",
      "babababobooooooaoabababa",
      "abababaooyyyyyyoobababab",
      "baoobaoyYYYYyyyyyobaooba",
      "abaoooyYYYYYYyyyyyooobab",
      "bbbbboYYYYYYYYyyyyobbbbb",
      "ababokkkkkkkkkkkkkkoabab",
      "bbbbokwwkkkYYkwwkkkobbbb",
      "abbbokwkkkkYYkwkkkkoabbb",
      "oooookkkkkkYYkkkkkkobooo",
      "bbbboykkkkYYyykkkkyobbbb",
      "bbcboyyyyyyyyyyykyyobbcb",
      "bbbbboyykyyyyyykyyobbbbb",
      "cbcoooyyykkkkkkyyyooobcb",
      "bcoobcoyyyyyyyyyyobcoobc",
      "cbcbcbcooyyyyyyoobcbcbcb",
      "bcbcbcboboooooococbcbcbc",
      "ccccccooccccccccoocccccc",
      "bcbcbcocbcbcocbcbobcbcbc",
      "ccccccccccccoccccccccccc",
      "bcccbcccbcccocccbcccbccc",
    ],
  }),
};

export type DisplayPictureName = keyof typeof ART;

export interface DisplayPictureProps {
  /** Which of the bundled pixel portraits to draw. */
  name: DisplayPictureName;
}

export const DisplayPicture = ({
  name,
  className,
  ...props
}: DisplayPictureProps & Omit<ComponentProps<"svg">, keyof DisplayPictureProps>) => (
  <svg
    data-slot="display-picture"
    aria-hidden
    viewBox={`0 0 ${GRID} ${GRID}`}
    className={cn("block size-full [shape-rendering:crispEdges]", className)}
    {...props}
  >
    {ART[name].map(({ color, path }) => (
      <path key={color} d={path} fill={color} />
    ))}
  </svg>
);
