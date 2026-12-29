/**
 * The transitions.dev patterns this panel uses (https://transitions.dev), as small React parts.
 * Each keeps the library's own hooks (`t-*` classes, `is-*` states) and its timing;
 * `transitions.css` holds the CSS. Every part has an enter and an exit, and reduced motion cuts both.
 */
import {
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

export function reducedMotion(): boolean {
  return (
    typeof matchMedia === "function" &&
    matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/** A library duration in ms, read from the stylesheet so the timing stays with its CSS value. */
export function durationOf(
  element: Element | null,
  name: string,
  fallback: number,
): number {
  if (!element) return fallback;
  const value = parseFloat(getComputedStyle(element).getPropertyValue(name));
  return Number.isFinite(value) ? value : fallback;
}

/*
 * The control track's parts, the same as the Token spend panel's: a panel reaches only its own
 * folder, so they are copied here, with its timings and its CSS hooks.
 */

/** `title` is the short line a pointer resting on the tab shows. */
export type TabOption = { id: string; label: string; title?: string };

/**
 * 16 Tabs sliding: a segmented switch whose lit pill slides to the picked tab. With `fit`, each tab
 * takes its words' width plus an even share of the rest, and the pill reads the picked tab's place;
 * its first place is set without a slide. Arrow keys, Home and End move between tabs.
 */
export function Tabs({
  options,
  value,
  onChange,
  label,
  className,
  fit,
}: {
  options: TabOption[];
  value: string;
  onChange: (id: string) => void;
  label: string;
  className?: string;
  fit?: boolean;
}) {
  const bar = useRef<HTMLDivElement>(null);
  const picked = Math.max(
    0,
    options.findIndex((option) => option.id === value),
  );

  useLayoutEffect(() => {
    const element = bar.current;
    if (!fit || !element) return;
    const read = () => {
      const tab = element.querySelectorAll<HTMLElement>(".t-tab")[picked];
      const pill = element.querySelector<HTMLElement>(".t-tabs-pill");
      if (!tab || !pill || tab.offsetWidth === 0) return;
      const first = !element.dataset.measured;
      if (first) pill.style.transition = "none";
      element.style.setProperty("--pill-x", `${tab.offsetLeft}px`);
      element.style.setProperty("--pill-w", `${tab.offsetWidth}px`);
      element.dataset.measured = "true";
      if (first) {
        void pill.offsetWidth;
        pill.style.transition = "";
      }
    };
    read();
    const sized = new ResizeObserver(read);
    sized.observe(element);
    // Where the window draws no frames the observer is silent; a timer still finds the tab's place.
    const timer = setInterval(read, 1000);
    return () => {
      sized.disconnect();
      clearInterval(timer);
    };
  }, [fit, picked, options.length]);

  const step = (event: KeyboardEvent<HTMLButtonElement>) => {
    const index = options.findIndex((option) => option.id === value);
    let next = -1;
    if (event.key === "ArrowRight") next = (index + 1) % options.length;
    else if (event.key === "ArrowLeft")
      next = (index - 1 + options.length) % options.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = options.length - 1;
    if (next < 0) return;
    event.preventDefault();
    onChange(options[next].id);
    bar.current?.querySelectorAll<HTMLButtonElement>(".t-tab")[next]?.focus();
  };

  return (
    <div
      ref={bar}
      className={["t-tabs", fit ? "t-tabs-fit" : "", className ?? ""]
        .filter(Boolean)
        .join(" ")}
      role="tablist"
      aria-label={label}
      style={
        {
          "--tab-count": String(options.length),
          "--tab-index": String(picked),
        } as CSSProperties
      }
    >
      <span className="t-tabs-pill" aria-hidden="true" />
      {options.map((option) => {
        const selected = option.id === value;
        return (
          <button
            key={option.id}
            type="button"
            className="t-tab"
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            title={option.title}
            onClick={() => onChange(option.id)}
            onKeyDown={step}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

type Page = { view: string; phase: "rest" | "in" | "out" };

/**
 * 08 Page side-by-side: the old page exits toward the side it came from, fading and blurring; the
 * new one enters from the other side. The track uses it to trade the view names for the ranges.
 */
export function Stage({
  view,
  rank,
  render,
}: {
  view: string;
  rank: (view: string) => number;
  render: (view: string) => ReactNode;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const [pages, setPages] = useState<Page[]>([{ view, phase: "rest" }]);
  const [dir, setDir] = useState(1);

  const front = pages[pages.length - 1];
  if (front.view !== view) {
    if (reducedMotion()) setPages([{ view, phase: "rest" }]);
    else {
      setDir(rank(view) >= rank(front.view) ? 1 : -1);
      setPages([
        { view: front.view, phase: "out" },
        { view, phase: "in" },
      ]);
    }
  }

  useLayoutEffect(() => {
    const element = wrap.current;
    if (!element || !pages.some((page) => page.phase === "out")) return;
    const done = setTimeout(
      () => {
        setPages((list) =>
          list
            .filter((page) => page.phase !== "out")
            .map((page) => ({ ...page, phase: "rest" })),
        );
      },
      durationOf(element, "--page-slide-dur", 250) + 120,
    );
    return () => clearTimeout(done);
  }, [pages]);

  return (
    <div
      ref={wrap}
      className="t-page-slide"
      style={{ "--page-dir": String(dir) } as CSSProperties}
    >
      {pages.map((page) => (
        <section
          key={page.view}
          className="t-page"
          data-phase={page.phase}
          aria-hidden={page.phase === "out" || undefined}
        >
          {render(page.view)}
        </section>
      ))}
    </div>
  );
}

/** 04 Text states swap: the old words exit up, blurring, and the new ones rise in. */
export function SwapText({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(text);

  useEffect(() => {
    const element = ref.current;
    if (text === shown) {
      element?.classList.remove("is-exit");
      return;
    }
    if (!element || reducedMotion()) {
      setShown(text);
      return;
    }
    element.classList.add("is-exit");
    const timer = setTimeout(
      () => {
        element.classList.remove("is-exit");
        element.classList.add("is-enter-start");
        setShown(text);
      },
      durationOf(element, "--text-swap-dur", 150),
    );
    return () => clearTimeout(timer);
  }, [text, shown]);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element || !element.classList.contains("is-enter-start")) return;
    void element.offsetHeight;
    element.classList.remove("is-enter-start");
  }, [shown]);

  return (
    <span
      ref={ref}
      className={`t-text-swap${className ? ` ${className}` : ""}`}
    >
      {shown}
    </span>
  );
}

/**
 * Number subtle change: each changed character rolls from the old to the new one, rising when the
 * value grows and falling when it shrinks.
 */
export function SubtleNumber({
  value,
  rank,
  className,
}: {
  value: string;
  rank: number;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [change, setChange] = useState<{
    from: string | null;
    to: string;
    rank: number;
    dir: 1 | -1;
    n: number;
  }>({
    from: null,
    to: value,
    rank,
    dir: 1,
    n: 0,
  });
  if (change.to !== value) {
    setChange({
      from: change.to,
      to: value,
      rank,
      dir: rank >= change.rank ? 1 : -1,
      n: change.n + 1,
    });
  }
  useEffect(() => {
    if (change.from === null) return;
    const done = setTimeout(
      () => {
        setChange((c) => (c.n === change.n ? { ...c, from: null } : c));
      },
      durationOf(ref.current, "--subtle-dur", 455) + 80,
    );
    return () => clearTimeout(done);
  }, [change.from, change.n]);
  const classes = `t-subtle-number${className ? ` ${className}` : ""}`;
  const { from, to } = change;
  if (from === null)
    return (
      <span ref={ref} className={classes}>
        {to}
      </span>
    );

  const sameLength = from.length === to.length;
  const style = { "--subtle-dir": String(change.dir) } as CSSProperties;
  return (
    <span
      ref={ref}
      key={change.n}
      className={`${classes} is-animating`}
      style={style}
      aria-label={to}
    >
      {[...to].map((character, index) =>
        sameLength && from[index] === character ? (
          <span className="t-subtle-same" key={index}>
            {character}
          </span>
        ) : (
          <span className="t-subtle-slot" key={index}>
            {sameLength ? (
              <span className="t-subtle-old" aria-hidden="true">
                {from[index]}
              </span>
            ) : null}
            <span className="t-subtle-new">{character}</span>
          </span>
        ),
      )}
    </span>
  );
}

type Phase = "in" | "rest" | "out";

/**
 * A view that changes for another (one variation for the next): the old view's parts fade, blur
 * and rise out (`is-out`), the height eases to the new view's size, then the new view's parts
 * rise in, staggered (`is-in`). The first view also rises in once when the panel first draws.
 */
export function ViewSwap({
  view,
  render,
}: {
  view: string;
  render: (view: string) => ReactNode;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(view);
  const [phase, setPhase] = useState<Phase>(() =>
    reducedMotion() ? "rest" : "in",
  );
  const phaseRef = useRef<Phase>(phase);
  phaseRef.current = phase;

  useEffect(() => {
    if (view === shown) {
      if (phaseRef.current === "out") {
        if (wrap.current) wrap.current.style.height = "";
        setPhase("rest");
      }
      return;
    }
    const element = wrap.current;
    if (reducedMotion() || !element) {
      setShown(view);
      setPhase("rest");
      return;
    }
    element.style.height = `${element.offsetHeight}px`;
    setPhase("out");
    const timer = setTimeout(() => {
      setShown(view);
      setPhase("in");
    }, 180);
    return () => clearTimeout(timer);
  }, [view, shown]);

  useLayoutEffect(() => {
    if (phase !== "in") return;
    const element = wrap.current;
    if (element && inner.current && element.style.height) {
      void element.offsetHeight;
      element.style.height = `${inner.current.scrollHeight}px`;
    }
    const timer = setTimeout(() => {
      if (wrap.current) wrap.current.style.height = "";
      setPhase("rest");
    }, 900);
    return () => clearTimeout(timer);
  }, [phase, shown]);

  return (
    <div ref={wrap} className="gs-stage" data-phase={phase}>
      <div ref={inner} className="gs-stage-inner">
        {render(shown)}
      </div>
    </div>
  );
}

/** One block of a view, in its place in the stagger. */
export function Part({
  order,
  className,
  title,
  children,
}: {
  order: number;
  className?: string;
  title?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={`gs-part${className ? ` ${className}` : ""}`}
      title={title}
      style={{ "--i": String(order) } as CSSProperties}
    >
      {children}
    </div>
  );
}

/**
 * Accordion collapse for a line that comes and goes: it opens with a fade and a lift, and folds
 * shut with a fade and blur, keeping its last words while it leaves. Its gap above lives inside it,
 * so a shut line takes no room at all.
 */
export function Fold({
  open,
  children,
}: {
  open: boolean;
  children: ReactNode;
}) {
  const kept = useRef<ReactNode>(children);
  if (open) kept.current = children;
  return (
    <div
      className="gs-fold"
      data-open={open ? "true" : "false"}
      aria-hidden={open ? undefined : true}
    >
      <div className="gs-fold-inner">
        <div className="gs-fold-pad">{open ? children : kept.current}</div>
      </div>
    </div>
  );
}

/**
 * Room on the rail. The rail sizes the panel's frame to the height the page asks for, and when
 * it has less room it clips the frame from outside, so nothing inside the frame can scroll on its
 * own. The content stays in the page's flow, so the page asks for its whole height with no script
 * at all. When an IntersectionObserver sees the rail show less than that, the content becomes a
 * scroller exactly as tall as the part that shows, and a spacer below it keeps the page's height
 * whole, so the panel still asks for all of it and grows back as soon as the rail has room. Only
 * the scroller moves, and its cut edge fades instead of clipping a line.
 */
const STEPS = Array.from({ length: 201 }, (_, i) => i / 200);

export function Fit({
  children,
  over,
}: {
  children: ReactNode;
  over?: ReactNode;
}) {
  const outer = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const [natural, setNatural] = useState(0);
  const [shows, setShows] = useState<number | null>(null);
  const [edges, setEdges] = useState({ top: false, bottom: false });

  useLayoutEffect(() => {
    const o = outer.current;
    const s = scroller.current;
    const c = content.current;
    if (!o || !s || !c) return;
    const edgesNow = () => {
      const top = s.scrollTop > 1;
      const bottom = s.scrollTop + s.clientHeight < s.scrollHeight - 1;
      setEdges((e) =>
        e.top === top && e.bottom === bottom ? e : { top, bottom },
      );
    };
    const sizeNow = () => {
      setNatural(Math.ceil(c.getBoundingClientRect().height));
      edgesNow();
    };
    sizeNow();
    const resize = new ResizeObserver(sizeNow);
    resize.observe(c);
    resize.observe(s);
    // How far down the rail shows the panel. A hidden panel (folded, off screen) keeps the last answer.
    const seen = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        if (!entry?.isIntersecting || entry.intersectionRect.height < 1) return;
        const to = Math.floor(
          entry.intersectionRect.bottom - entry.boundingClientRect.top,
        );
        setShows((was) => (was === to ? was : to));
      },
      { threshold: STEPS },
    );
    seen.observe(o);
    s.addEventListener("scroll", edgesNow, { passive: true });
    return () => {
      resize.disconnect();
      seen.disconnect();
      s.removeEventListener("scroll", edgesNow);
    };
  }, []);

  const cut =
    shows !== null && natural > 0 && shows < natural - 1 ? shows : null;
  return (
    <div ref={outer} className="gs-fit">
      <div
        ref={scroller}
        className="gs-scroll"
        style={cut === null ? undefined : { height: cut }}
        data-cut={cut === null ? "false" : "true"}
        data-top={edges.top ? "true" : "false"}
        data-bottom={edges.bottom ? "true" : "false"}
      >
        <div ref={content}>{children}</div>
      </div>
      {cut === null ? null : (
        <div style={{ height: natural - cut }} aria-hidden="true" />
      )}
      {over}
    </div>
  );
}

const TIP_GAP = 4;

/**
 * Tooltip open/close, drawn in Fit's `over`, outside the scroller, so neither the scroller's cut
 * nor its faded edge reaches it. It rises in after a short delay, glides from one anchor to the
 * next while open, and fades out keeping its last words. It sits over its anchor, under it when
 * the shown part has no room above, and never past the shown part's edges or the frame's sides.
 */
export function Tip({
  anchor,
  children,
}: {
  anchor: HTMLElement | null;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const kept = useRef<ReactNode>(null);
  if (anchor) kept.current = children;

  useLayoutEffect(() => {
    const tip = ref.current;
    if (!tip) return;
    if (anchor && anchor.isConnected) placeTip(tip, anchor);
    else if (tip.dataset.open === "true") tip.dataset.open = "false";
  });

  // While open it keeps to its anchor as the body scrolls or the rail gives the panel more or less room.
  useEffect(() => {
    const tip = ref.current;
    const outer = tip?.parentElement;
    if (!tip || !outer || !anchor) return;
    const again = () => {
      if (anchor.isConnected && tip.dataset.open === "true")
        placeTip(tip, anchor);
    };
    const scroller = outer.querySelector(":scope > .gs-scroll");
    const sized = new ResizeObserver(again);
    sized.observe(outer);
    if (scroller) sized.observe(scroller);
    scroller?.addEventListener("scroll", again, { passive: true });
    return () => {
      sized.disconnect();
      scroller?.removeEventListener("scroll", again);
    };
  }, [anchor]);

  return (
    <div
      ref={ref}
      className="gs-tip"
      role="tooltip"
      aria-hidden={anchor ? undefined : true}
    >
      {anchor ? children : kept.current}
    </div>
  );
}

function placeTip(tip: HTMLElement, anchor: HTMLElement) {
  const outer = tip.parentElement;
  if (!outer) return;
  const base = outer.getBoundingClientRect();
  const shown = (
    outer.querySelector(":scope > .gs-scroll") ?? outer
  ).getBoundingClientRect();
  const at = anchor.getBoundingClientRect();
  const w = tip.offsetWidth;
  const h = tip.offsetHeight;
  // The shown part is the scroller: its whole height, or the part the rail shows once Fit cuts it.
  const top = shown.top - base.top;
  const bottom = shown.bottom - base.top;
  const right = base.width;
  let side = "above";
  let y = at.top - base.top - TIP_GAP - h;
  if (y < top) {
    side = "below";
    y = at.bottom - base.top + TIP_GAP;
  }
  y = Math.max(top, Math.min(y, bottom - h));
  const x = Math.max(
    0,
    Math.min(at.left + at.width / 2 - base.left - w / 2, right - w),
  );
  tip.style.setProperty("--tip-x", `${Math.round(x)}px`);
  tip.style.setProperty("--tip-y", `${Math.round(y)}px`);
  tip.dataset.side = side;
  if (tip.dataset.open !== "true") {
    // Shut, it takes its place at once, so only the appear plays.
    void tip.offsetWidth;
    tip.dataset.open = "true";
  }
}
