import sharp from "sharp";
import { z } from "zod";

const lab = z.tuple([z.number(), z.number(), z.number()]);

/** One OKLab color: lightness, then green to red, then blue to yellow. */
export type Lab = z.infer<typeof lab>;

const visualSchema = z.object({
  grid: z.array(lab),
  palette: z.array(z.object({ color: lab, weight: z.number() })),
});

type Visual = z.infer<typeof visualSchema>;

const linear = (v: number) => (v <= 10 ? v / 3294.6 : ((v / 255 + 0.055) / 1.055) ** 2.4);

const oklab = (red: number, green: number, blue: number) => {
  const r = linear(red);
  const g = linear(green);
  const b = linear(blue);
  const l = Math.cbrt(0.41222147 * r + 0.53633254 * g + 0.05144599 * b);
  const m = Math.cbrt(0.2119035 * r + 0.68069955 * g + 0.10739696 * b);
  const s = Math.cbrt(0.08830246 * r + 0.28171884 * g + 0.6299787 * b);

  return [
    0.21045426 * l + 0.79361779 * m - 0.00407205 * s,
    1.9779985 * l - 2.42859221 * m + 0.45059371 * s,
    0.02590404 * l + 0.78277177 * m - 0.80867577 * s,
  ] satisfies Lab;
};

/** A `#rrggbb` color as OKLab. */
export const fromHex = (hex: string) =>
  oklab(
    Number.parseInt(hex.slice(1, 3), 16),
    Number.parseInt(hex.slice(3, 5), 16),
    Number.parseInt(hex.slice(5, 7), 16),
  );

const distance = (a: Lab, b: Lab) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** What search compares of a JPEG, PNG or WebP under 16 megapixels: its layout, its palette and a small preview. */
export const describeImage = async (bytes: Buffer) => {
  const image = sharp(bytes, { limitInputPixels: 16_000_000 })
    .rotate()
    .flatten({ background: "white" })
    .toColourspace("srgb");

  const { format } = await image.metadata();

  if (!["jpeg", "png", "webp"].includes(format)) {
    throw new Error("Unsupported format");
  }

  const swatches = new Map<Lab, string>();

  const pixels = async (size: number) => {
    const rgb = await image.clone().resize(size, size, { fit: "fill" }).raw().toBuffer();

    return Array.from({ length: size * size }, (_, i) => {
      const color = oklab(rgb.readUInt8(i * 3), rgb.readUInt8(i * 3 + 1), rgb.readUInt8(i * 3 + 2));
      swatches.set(color, `#${rgb.toString("hex", i * 3, i * 3 + 3)}`);

      return color;
    });
  };

  const samples = await pixels(64);
  const bins = new Map<string, { color: Lab; weight: number }>();

  for (const color of samples) {
    const key = color.map((v) => Math.round(v * 16)).join("/");
    const bin = bins.get(key) ?? { color, weight: 0 };
    bin.weight += 1 / samples.length;
    bins.set(key, bin);
  }

  const sorted = [...bins.values()].toSorted((a, b) => b.weight - a.weight);
  const palette: Visual["palette"] = [];

  for (const bin of sorted) {
    const near = palette.find((p) => distance(p.color, bin.color) < 0.08);

    if (near) {
      near.weight += bin.weight;
    } else if (palette.length < 12) {
      palette.push(bin);
    }
  }

  const jpeg = await image
    .clone()
    .resize(320, 320, { background: "white", fit: "contain" })
    .jpeg()
    .toBuffer();

  return {
    colors: palette
      .toSorted((a, b) => b.weight - a.weight)
      .slice(0, 5)
      .flatMap((p) => swatches.get(p.color) ?? []),
    jpeg: `data:image/jpeg;base64,${jpeg.toString("base64")}`,
    visual: { grid: await pixels(8), palette },
  };
};
