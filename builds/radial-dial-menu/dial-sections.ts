import type { ComponentType } from "react";
import {
  Activity,
  Bell,
  ChartLine,
  CircleDot,
  Clock,
  Columns2,
  FileText,
  Globe,
  Grid2x2,
  Hash,
  LayoutDashboard,
  List,
  LogOut,
  Maximize,
  Menu,
  NotebookText,
  Paintbrush,
  PanelsTopLeft,
  Pencil,
  Rocket,
  Settings,
  Shield,
  SlidersHorizontal,
  Smile,
  SquareCheck,
  Star,
  Table2,
  Trash2,
  User,
  Users,
} from "lucide-react";

export type DialIcon = ComponentType<{ className?: string; strokeWidth?: number }>;

export interface DialEntry {
  icon: DialIcon;
  id: string;
  label: string;
}

export interface DialSection {
  /** Degrees clockwise from three o'clock. Left out, sections share the rim evenly. */
  angle?: number;
  /** Entry the section opens on; the first one when left out. */
  defaultEntry?: string;
  entries: readonly DialEntry[];
  icon: DialIcon;
  id: string;
  label: string;
}

export const DEFAULT_SECTIONS: readonly DialSection[] = [
  {
    angle: 0,
    defaultEntry: "design-chat",
    entries: [
      { icon: SquareCheck, id: "all", label: "Tasks" },
      { icon: Hash, id: "design-chat", label: "Design chat" },
      { icon: FileText, id: "project", label: "Project management" },
      { icon: NotebookText, id: "notes", label: "Meeting notes" },
      { icon: Table2, id: "marketing", label: "Sales marketing" },
    ],
    icon: SquareCheck,
    id: "tasks",
    label: "Tasks",
  },
  {
    angle: 45,
    defaultEntry: "community",
    entries: [
      { icon: Rocket, id: "launches", label: "Launches" },
      { icon: CircleDot, id: "shots", label: "Shots" },
      { icon: Users, id: "community", label: "Community" },
      { icon: Activity, id: "issues", label: "Issues" },
    ],
    icon: Globe,
    id: "browser",
    label: "Browser",
  },
  {
    angle: 90,
    entries: [
      { icon: LayoutDashboard, id: "dashboard", label: "Dashboard" },
      { icon: ChartLine, id: "analytics", label: "Analytics" },
      { icon: FileText, id: "reports", label: "Reports" },
    ],
    icon: Menu,
    id: "menu",
    label: "Menu",
  },
  {
    angle: 135,
    entries: [
      { icon: Columns2, id: "split", label: "Split view" },
      { icon: Grid2x2, id: "grid", label: "Grid view" },
      { icon: List, id: "list", label: "List view" },
      { icon: Maximize, id: "focus", label: "Focus mode" },
    ],
    icon: PanelsTopLeft,
    id: "layout",
    label: "Layout",
  },
  {
    angle: 180,
    entries: [
      { icon: SlidersHorizontal, id: "general", label: "General" },
      { icon: Paintbrush, id: "appearance", label: "Appearance" },
      { icon: Bell, id: "notifications", label: "Notifications" },
      { icon: Shield, id: "privacy", label: "Privacy" },
    ],
    icon: Settings,
    id: "settings",
    label: "Settings",
  },
  {
    angle: 225,
    defaultEntry: "status",
    entries: [
      { icon: Pencil, id: "edit", label: "Edit profile" },
      { icon: Smile, id: "status", label: "Status" },
      { icon: LogOut, id: "log-out", label: "Log out" },
    ],
    icon: User,
    id: "profile",
    label: "Profile",
  },
  {
    angle: 315,
    entries: [
      { icon: Clock, id: "recent", label: "Recent files" },
      { icon: Users, id: "shared", label: "Shared with me" },
      { icon: Star, id: "starred", label: "Starred" },
      { icon: Trash2, id: "trash", label: "Trash" },
    ],
    icon: FileText,
    id: "files",
    label: "Files",
  },
];
