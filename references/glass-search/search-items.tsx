import type { ReactNode } from "react";
import {
  FileAudio,
  FileImage,
  FileText,
  FolderOpen,
  Moon,
  PanelRight,
  Share2,
  SquarePen,
  Ticket,
} from "lucide-react";

export interface GlassSearchItem {
  id: string;
  label: string;
  /** Groups items behind a filter chip, such as "Files". */
  scope: string;
  /** Short text on the right, a shortcut or a date. */
  hint?: string;
  icon?: ReactNode;
  /** Extra words the query can match. */
  keywords?: string;
}

export const SEARCH_ITEMS: GlassSearchItem[] = [
  { hint: "⌘ N", icon: <SquarePen />, id: "new-note", label: "New note", scope: "Commands" },
  {
    hint: "Yesterday",
    icon: <FileText />,
    id: "night-train",
    keywords: "travel",
    label: "Night train itinerary",
    scope: "Files",
  },
  {
    hint: "⌘ ⇧ D",
    icon: <Moon />,
    id: "dusk",
    keywords: "dark theme appearance night",
    label: "Switch to dusk mode",
    scope: "Commands",
  },
  {
    hint: "Fri",
    icon: <FileImage />,
    id: "viaduct",
    keywords: "photo picture",
    label: "Viaduct at last light",
    scope: "Files",
  },
  {
    hint: "⌘ ⇧ S",
    icon: <Share2 />,
    id: "share",
    keywords: "invite send",
    label: "Share this folder",
    scope: "Commands",
  },
  {
    hint: "12 Dec",
    icon: <FileAudio />,
    id: "platform",
    keywords: "recording sound",
    label: "Platform nine ambience",
    scope: "Files",
  },
  {
    hint: "⌘ \\",
    icon: <PanelRight />,
    id: "sidebar",
    keywords: "panel hide show",
    label: "Toggle sidebar",
    scope: "Commands",
  },
  {
    hint: "8 items",
    icon: <Ticket />,
    id: "tickets",
    keywords: "travel train",
    label: "Tickets and receipts",
    scope: "Folders",
  },
  {
    hint: "24 items",
    icon: <FolderOpen />,
    id: "field-notes",
    keywords: "journal",
    label: "Field notes",
    scope: "Folders",
  },
];

const rank = ({ keywords = "", label, scope }: GlassSearchItem, query: string) => {
  const name = label.toLowerCase();

  if (name.startsWith(query)) {
    return 0;
  }

  if (name.includes(` ${query}`)) {
    return 1;
  }

  if (name.includes(query)) {
    return 2;
  }

  return `${keywords} ${scope}`.toLowerCase().includes(query) ? 3 : 4;
};

export const searchItems = (items: GlassSearchItem[], query: string, scope: string | null) => {
  const needle = query.trim().toLowerCase();

  const scored = items.flatMap((item) => {
    const score = needle === "" ? 0 : rank(item, needle);

    return score < 4 && (scope === null || item.scope === scope) ? [{ item, score }] : [];
  });

  return scored.toSorted((left, right) => left.score - right.score).map(({ item }) => item);
};
