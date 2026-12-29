import type { ReactNode } from "react";

export interface AuthProvider {
  id: string;
  mark: ReactNode;
  name: string;
}

const HaloMark = () => (
  <svg aria-hidden viewBox="0 0 24 24" className="size-6">
    <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="3" />
    <circle cx="12" cy="12" r="2.4" fill="currentColor" />
  </svg>
);

const PrismMark = () => (
  <svg aria-hidden viewBox="0 0 24 24" className="size-6" fill="currentColor">
    <path d="M11.2 3.4 2.9 18.6a1 1 0 0 0 .9 1.4h7.4V3.4Z" />
    <path d="m12.8 3.4 8.3 15.2a1 1 0 0 1-.9 1.4h-7.4V3.4Z" opacity=".55" />
  </svg>
);

const OrbitMark = () => (
  <svg aria-hidden viewBox="0 0 24 24" className="size-6">
    <g fill="none" stroke="currentColor" strokeWidth="2.4">
      <ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(45 12 12)" />
      <ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(-45 12 12)" />
    </g>
  </svg>
);

export const defaultProviders: AuthProvider[] = [
  { id: "halo", mark: <HaloMark />, name: "Halo" },
  { id: "prism", mark: <PrismMark />, name: "Prism" },
  { id: "orbit", mark: <OrbitMark />, name: "Orbit" },
];
