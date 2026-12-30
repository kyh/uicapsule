"use client";

import { LiteralUi, LiteralUiHeader, LiteralUiNavigation, LiteralUiPages } from "./literal-ui";
import type { Pun } from "./literal-pages";

export const controls = {
  page: {
    default: "toast",
    label: "Page",
    options: [
      { label: "Toast", value: "toast" },
      { label: "Switch", value: "switch" },
      { label: "Menu", value: "menu" },
      { label: "Button", value: "button" },
      { label: "Cookie", value: "cookie" },
      { label: "Spinner", value: "spinner" },
      { label: "Container", value: "container" },
    ],
    type: "select",
  },
  tour: { default: true, label: "Auto tour", type: "boolean" },
  theme: {
    default: "light",
    label: "Theme",
    options: [
      { label: "Light", value: "light" },
      { label: "Dark", value: "dark" },
    ],
    type: "select",
  },
} as const;

interface PreviewProps {
  page: Pun;
  tour: boolean;
  theme: "light" | "dark";
}

const Preview = ({
  page = controls.page.default,
  tour = controls.tour.default,
  theme = controls.theme.default,
}: Partial<PreviewProps>) => (
  <LiteralUi className="min-h-dvh" page={page} tour={tour} theme={theme}>
    <LiteralUiHeader />
    <LiteralUiNavigation />
    <LiteralUiPages />
  </LiteralUi>
);

export default Preview;
