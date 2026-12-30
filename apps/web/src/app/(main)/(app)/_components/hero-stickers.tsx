import { RiClaudeFill } from "@remixicon/react";

const CODEX_LOGO =
  "M8.086.457a6.105 6.105 0 013.046-.415c1.333.153 2.521.72 3.564 1.7a.117.117 0 00.107.029c1.408-.346 2.762-.224 4.061.366l.063.03.154.076c1.357.703 2.33 1.77 2.918 3.198.278.679.418 1.388.421 2.126a5.655 5.655 0 01-.18 1.631.167.167 0 00.04.155 5.982 5.982 0 011.578 2.891c.385 1.901-.01 3.615-1.183 5.14l-.182.22a6.063 6.063 0 01-2.934 1.851.162.162 0 00-.108.102c-.255.736-.511 1.364-.987 1.992-1.199 1.582-2.962 2.462-4.948 2.451-1.583-.008-2.986-.587-4.21-1.736a.145.145 0 00-.14-.032c-.518.167-1.04.191-1.604.185a5.924 5.924 0 01-2.595-.622 6.058 6.058 0 01-2.146-1.781c-.203-.269-.404-.522-.551-.821a7.74 7.74 0 01-.495-1.283 6.11 6.11 0 01-.017-3.064.166.166 0 00.008-.074.115.115 0 00-.037-.064 5.958 5.958 0 01-1.38-2.202 5.196 5.196 0 01-.333-1.589 6.915 6.915 0 01.188-2.132c.45-1.484 1.309-2.648 2.577-3.493.282-.188.55-.334.802-.438.286-.12.573-.22.861-.304a.129.129 0 00.087-.087A6.016 6.016 0 015.635 2.31C6.315 1.464 7.132.846 8.086.457zm-.804 7.85a.848.848 0 00-1.473.842l1.694 2.965-1.688 2.848a.849.849 0 001.46.864l1.94-3.272a.849.849 0 00.007-.854l-1.94-3.393zm5.446 6.24a.849.849 0 000 1.695h4.848a.849.849 0 000-1.696h-4.848z";

const GROK_LOGO =
  "M9.27 15.29l7.978-5.897c.391-.29.95-.177 1.137.272.98 2.369.542 5.215-1.41 7.169-1.951 1.954-4.667 2.382-7.149 1.406l-2.711 1.257c3.889 2.661 8.611 2.003 11.562-.953 2.341-2.344 3.066-5.539 2.388-8.42l.006.007c-.983-4.232.242-5.924 2.75-9.383.06-.082.12-.164.179-.248l-3.301 3.305v-.01L9.267 15.292M7.623 16.723c-2.792-2.67-2.31-6.801.071-9.184 1.761-1.763 4.647-2.483 7.166-1.425l2.705-1.25a7.808 7.808 0 00-1.829-1A8.975 8.975 0 005.984 5.83c-2.533 2.536-3.33 6.436-1.962 9.764 1.022 2.487-.653 4.246-2.34 6.022-.599.63-1.199 1.259-1.682 1.925l7.62-6.815";

const GEMINI_LOGO =
  "M20.616 10.835a14.147 14.147 0 01-4.45-3.001 14.111 14.111 0 01-3.678-6.452.503.503 0 00-.975 0 14.134 14.134 0 01-3.679 6.452 14.155 14.155 0 01-4.45 3.001c-.65.28-1.318.505-2.002.678a.502.502 0 000 .975c.684.172 1.35.397 2.002.677a14.147 14.147 0 014.45 3.001 14.112 14.112 0 013.679 6.453.502.502 0 00.975 0c.172-.685.397-1.351.677-2.003a14.145 14.145 0 013.001-4.45 14.113 14.113 0 016.453-3.678.503.503 0 000-.975 13.245 13.245 0 01-2.003-.678z";

/**
 * Claude's mark, cut out as a sticker: `.hero-sticker` in `hero.css` draws the edge. The paths in this
 * file are from lobehub/lobe-icons (MIT).
 */
export const ClaudeSticker = () => <RiClaudeFill className="hero-sticker" data-agent="claude" />;

/** Grok's mark as a sticker, its ring backed in white. */
export const GrokSticker = () => (
  <svg className="hero-sticker" viewBox="-3.5 -3.5 31 31" data-agent="grok">
    <circle cx="12" cy="12" r="7" />
    <path d={GROK_LOGO} fill="currentColor" />
  </svg>
);

/** Codex's mark as a sticker, its prompt left white. */
export const CodexSticker = () => (
  <svg className="hero-sticker" viewBox="-2 -2 28 28" data-agent="codex">
    <linearGradient id="hero-codex" x2="0" y2="1">
      <stop offset="0" />
      <stop offset="0.5" />
      <stop offset="1" />
    </linearGradient>
    <path d={CODEX_LOGO} fill="url(#hero-codex)" fillRule="evenodd" />
  </svg>
);

/** Gemini's mark as a sticker: a blue star with a color fading in from three of its points. */
export const GeminiSticker = () => (
  <svg className="hero-sticker" viewBox="-2 -2 28 28" data-agent="gemini">
    <defs>
      <linearGradient
        id="hero-gemini-green"
        gradientUnits="userSpaceOnUse"
        x1="7"
        y1="15.5"
        x2="11"
        y2="12"
      >
        <stop />
        <stop offset="1" stopOpacity="0" />
      </linearGradient>
      <linearGradient
        id="hero-gemini-red"
        gradientUnits="userSpaceOnUse"
        x1="8"
        y1="5.5"
        x2="11.5"
        y2="11"
      >
        <stop />
        <stop offset="1" stopOpacity="0" />
      </linearGradient>
      <linearGradient
        id="hero-gemini-yellow"
        gradientUnits="userSpaceOnUse"
        x1="3.5"
        y1="13.5"
        x2="17.5"
        y2="12"
      >
        <stop />
        <stop offset="0.46" stopOpacity="0" />
      </linearGradient>
    </defs>
    <path d={GEMINI_LOGO} />
    <path d={GEMINI_LOGO} fill="url(#hero-gemini-green)" />
    <path d={GEMINI_LOGO} fill="url(#hero-gemini-red)" />
    <path d={GEMINI_LOGO} fill="url(#hero-gemini-yellow)" />
  </svg>
);
