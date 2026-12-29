/**
 * The figures' icons: one stroke set, drawn after Lucide (lucide.dev, ISC licence) on its 24-unit
 * grid, in the text's own color. Each names its word for a pointer resting on it and for a screen
 * reader, so no word sits under a number.
 */
import type { ReactNode } from "react";

export type IconName = "contributions" | "commits" | "merged" | "stars" | "streak";

const SHAPES: Record<IconName, ReactNode> = {
  contributions: <path d="M22 12h-4l-3 9L9 3l-3 9H2" />,
  commits: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M3 12h6M15 12h6" />
    </>
  ),
  merged: (
    <>
      <circle cx="18" cy="18" r="3" />
      <circle cx="6" cy="6" r="3" />
      <path d="M6 21V9a9 9 0 0 0 9 9" />
    </>
  ),
  stars: <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z" />,
  streak: (
    <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
  ),
};

export function Icon({ name, label }: { name: IconName; label: string }) {
  return (
    <svg className="gs-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label={label}>
      <title>{label}</title>
      {SHAPES[name]}
    </svg>
  );
}
