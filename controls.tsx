/**
 * The one track at the top of the panel, the same as Token spend's: the four view names fill it, and
 * past a hairline the range button opens the four ranges in their place. Views and ranges light the
 * same pill, which slides to each pick; then the view names slide back. Escape or a press outside
 * the track closes it too. A view that shows nothing by range dims the button and leaves it shut.
 */
import { useEffect, useRef, useState } from "react";
import { Stage, SwapText, type TabOption, Tabs } from "./motion";

const Chevron = () => (
  <svg className="gs-chev" width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
    <path d="M2.5 3.75L5 6.25l2.5-2.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** How long a picked range stays in view before the view names come back, so the slide is seen. */
const SETTLE_MS = 220;

export function Controls({ views, ranges, view, range, rangeOff, onView, onRange }: {
  views: TabOption[];
  ranges: TabOption[];
  view: string;
  range: string;
  /** Why the range does not apply to this view, or null when it does. */
  rangeOff: string | null;
  onView: (id: string) => void;
  onRange: (id: string) => void;
}) {
  const row = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const settle = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (settle.current) clearTimeout(settle.current);
  }, []);

  useEffect(() => {
    if (!open) return;
    const press = (event: PointerEvent) => {
      if (!(event.target instanceof Node) || !row.current?.contains(event.target)) setOpen(false);
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", press);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", press);
      document.removeEventListener("keydown", key);
    };
  }, [open]);

  const pick = (id: string) => {
    onRange(id);
    if (settle.current) clearTimeout(settle.current);
    settle.current = setTimeout(() => setOpen(false), SETTLE_MS);
  };
  const rangeName = ranges.find((option) => option.id === range)?.label ?? range;
  const listing = open && rangeOff === null;

  return (
    <div ref={row} className="gs-track">
      <div className="gs-track-main">
        <Stage
          view={listing ? "ranges" : "views"}
          rank={(page) => (page === "ranges" ? 1 : 0)}
          render={(page) =>
            page === "ranges" ? (
              <Tabs options={ranges} value={range} onChange={pick} label="Time range" fit className="gs-bare" />
            ) : (
              <Tabs options={views} value={view} onChange={onView} label="GitHub view" fit className="gs-bare" />
            )
          }
        />
      </div>
      <span className="gs-track-rule" aria-hidden="true" />
      <button
        type="button"
        className="gs-range-button"
        aria-expanded={listing}
        aria-disabled={rangeOff !== null || undefined}
        aria-label={rangeOff ?? `Time range: ${rangeName}`}
        title={rangeOff ?? "Time range"}
        onClick={() => {
          if (rangeOff === null) setOpen((was) => !was);
        }}
      >
        <SwapText text={rangeName} />
        <Chevron />
      </button>
    </div>
  );
}
