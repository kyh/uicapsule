export type KilnPalette = "copper" | "ember" | "gas" | "rose";

interface PaletteColors {
  bright: string;
  core: string;
  halo: string;
  main: string;
}

/** Each palette is a flame colour a kiln can really burn. */
export const palettes: Record<KilnPalette, PaletteColors> = {
  copper: { bright: "#eafff1", core: "#ecfff0", halo: "#1f9e6e", main: "#93c9a9" },
  ember: { bright: "#fff7e0", core: "#fff7e0", halo: "#d96b27", main: "#c9a881" },
  gas: { bright: "#eaf3ff", core: "#eef6ff", halo: "#2f6be0", main: "#94b0d8" },
  rose: { bright: "#ffeef2", core: "#fff1ee", halo: "#d63a5c", main: "#d3a0aa" },
};
