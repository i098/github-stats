import type { PanelProps, PanelSummaryPart } from "@infinitary/contracts";
import { Empty, useMinute } from "@infinitary/ui";
import { type CSSProperties, type ReactNode, useEffect, useState } from "react";
import styles from "./stats.css";
import motionCss from "./transitions.css";
import { Controls } from "./controls";
import { Icon, type IconName } from "./icons";
import {
  Fit,
  Fold,
  Part,
  SubtleNumber,
  type TabOption,
  Tip,
  ViewSwap,
} from "./motion";
import {
  type Point,
  type RangeId,
  type RangeView,
  type StarLog,
  type Stats,
  type Sum,
  type Variant,
  MERGED_KEY,
  MERGED_PREV,
  RANGE_IDS,
  RANGE_LABELS,
  RANGE_TITLES,
  VARIANTS,
  ago,
  change,
  fmtMonth,
  fmtWeekday,
  isRange,
  isVariant,
  levels,
  num,
  parseYmd,
  rangeView,
  series,
  starsIn,
  streak,
  sumText,
  ymd,
} from "./model";

import { activity } from "./activity";
type Data = Awaited<ReturnType<typeof activity>>;
const DASH = "–";
const RANGES: TabOption[] = RANGE_IDS.map((id) => ({
  id,
  label: RANGE_LABELS[id],
  title: RANGE_TITLES[id],
}));
/** Repos shows what the work is written in and where it went, which no range changes. */
const RANGE_OFF = "Repos does not change with the range";

/** A page is one view of one range; Repos has one page for every range. */
const pageOf = (variant: Variant, range: RangeId) =>
  variant === "repos" ? "repos" : `${variant}|${range}`;
const fromPage = (page: string): [Variant, RangeId] => {
  const [v, r] = page.split("|");
  return [isVariant(v) ? v : "pulse", isRange(r) ? r : "total"];
};

const vars = (values: Record<string, string | number>) =>
  values as CSSProperties;

// --- small parts -------------------------------------------------------------------

function Count({
  value,
  fallback = DASH,
}: {
  value: number | null | undefined;
  fallback?: string;
}) {
  if (value === null || value === undefined)
    return <span className="gs-dim">{fallback}</span>;
  return <SubtleNumber value={num(value)} rank={value} />;
}

function SumText({ s }: { s: Sum }) {
  return <SubtleNumber value={sumText(s)} rank={s.value} />;
}

function Spark({ values, lit }: { values: (number | null)[]; lit?: boolean }) {
  const max = Math.max(1, ...values.map((v) => v ?? 0));
  const n = values.length;
  let d = "";
  let pen = false;
  values.forEach((v, i) => {
    if (v === null) {
      pen = false;
      return;
    }
    const x = n > 1 ? (i / (n - 1)) * 100 : 0;
    const y = 15 - (v / max) * 14;
    d += `${pen ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`;
    pen = true;
  });
  return (
    <svg
      className="gs-spark"
      data-lit={lit ? "true" : "false"}
      viewBox="0 0 100 16"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {d ? <path d={d} pathLength={1} /> : null}
    </svg>
  );
}

// --- Pulse: the range's contributions beside the streak, its bars, then commits, merged and stars ---

function Stars({
  range,
  view,
  stats,
  stars,
}: {
  range: RangeId;
  view: RangeView;
  stats: Stats;
  stars?: StarLog;
}) {
  const got = starsIn(range, view.start, stats, stars);
  if (got === null) return <span className="gs-dim">{DASH}</span>;
  if (!got.gained)
    return <SubtleNumber value={num(got.value)} rank={got.value} />;
  // Exact count renders as a plain number; only an incomplete read keeps the lower-bound mark.
  return (
    <SubtleNumber
      value={`${got.partial ? "≥" : ""}${num(got.value)}`}
      rank={got.value}
    />
  );
}

function starsTitle(range: RangeId, view: RangeView, stars?: StarLog): string {
  if (range === "total") return "Stars on your repositories";
  const got = stars ? stars.log.filter((s) => s.at >= view.start).length : 0;
  if (stars && stars.from > view.start) {
    return `At least ${got} new stars ${view.words}: star history reaches back to ${new Date(stars.from).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;
  }
  return `New stars on your repositories ${view.words}`;
}

/** One figure: its icon, which names it, then its number, as Pulse and Grid show them. */
function Figure({
  icon,
  value,
  title,
}: {
  icon: IconName;
  value: ReactNode;
  title?: string;
}) {
  return (
    <span className="gs-fig" title={title}>
      <Icon name={icon} label={icon} />
      <b>{value}</b>
    </span>
  );
}

function StreakValue({ st }: { st: Sum }) {
  return (
    <SubtleNumber
      value={`${st.value}${st.partial ? "+" : ""}`}
      rank={st.value}
    />
  );
}

const STREAK_TITLE =
  "Consecutive commit days. Today can still count until midnight.";

function Pulse({
  range,
  view,
  points,
  stats,
  stars,
}: {
  range: RangeId;
  view: RangeView;
  points: Point[];
  stats: Stats;
  stars?: StarLog;
}) {
  const max = Math.max(1, ...view.slots.map((s) => s.total ?? 0));
  const st = streak(points);
  const merged = stats.counts?.[MERGED_KEY[range]]?.value;
  return (
    <div className="gs-view">
      {/* The number on the left, its foot on the bars' foot; the bars' span below them. */}
      <Part order={0} className="gs-pulse">
        <span className="gs-hero" title={`Contributions ${view.words}`}>
          <Icon name="contributions" label="contributions" />
          <span
            className="gs-hero-num"
            aria-label={`${sumText(view.total)} contributions ${view.words}`}
          >
            <SumText s={view.total} />
          </span>
        </span>
        <div
          className="gs-bars"
          data-dense={view.slots.length > 40 ? "true" : "false"}
          role="img"
          aria-label={`Contributions ${view.words}, ${view.slots.length} bars`}
        >
          {view.slots.map((slot, j) => (
            <div
              key={slot.key}
              className="gs-bar"
              data-today={slot.now ? "true" : "false"}
              data-known={slot.total === null ? "false" : "true"}
              title={slot.title}
            >
              <span
                className="gs-grow"
                style={vars({
                  height: `${slot.total === null ? 0 : (slot.total / max) * 100}%`,
                  "--j": j,
                })}
              />
            </div>
          ))}
        </div>
        <div className="gs-axis">
          <span>{view.axis[0]}</span>
          <span>{view.axis[1]}</span>
        </div>
      </Part>
      <Part order={1} className="gs-figs">
        <Figure
          icon="commits"
          value={<SumText s={view.commits} />}
          title={`Commits ${view.words}`}
        />
        <Figure
          icon="merged"
          value={<Count value={merged} />}
          title={`Pull requests merged ${view.words}`}
        />
        <Figure
          icon="stars"
          value={
            <Stars range={range} view={view} stats={stats} stars={stars} />
          }
          title={starsTitle(range, view, stars)}
        />
        <Figure
          icon="streak"
          value={<StreakValue st={st} />}
          title={STREAK_TITLE}
        />
      </Part>
    </div>
  );
}

// --- Grid: sixteen weeks of days, as GitHub's own calendar ---------------------------

const WEEKS = 16;
const DAY_LETTERS: Record<number, string> = { 1: "M", 3: "W", 5: "F" };

/**
 * The day a pointer rests on, by its square: the panel draws the day's tooltip over the whole body,
 * outside the view, so the view's own edges never cut it.
 */
type Aim = (square: HTMLElement | null) => void;

function Grid({
  range,
  view,
  points,
  stats,
  stars,
  aim,
  onAim,
}: {
  range: RangeId;
  view: RangeView;
  points: Point[];
  stats: Stats;
  stars?: StarLog;
  aim: string | null;
  onAim: Aim;
}) {
  const today = parseYmd(points[points.length - 1].date);
  const byDate = new Map(points.map((p) => [p.date, p]));
  const start = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() - today.getDay() - (WEEKS - 1) * 7,
  );
  const columns = Array.from({ length: WEEKS }, (_, c) =>
    Array.from({ length: 7 }, (_, r) => {
      const date = new Date(
        start.getFullYear(),
        start.getMonth(),
        start.getDate() + c * 7 + r,
      );
      return date > today ? null : (byDate.get(ymd(date)) ?? null);
    }),
  );
  const shown = columns.flat().filter((p): p is Point => p !== null);
  const level = levels(shown);
  const st = streak(points);
  const merged = stats.counts?.[MERGED_KEY[range]]?.value;
  const total = sumText(view.total);
  // Leaving the Grid takes its tooltip with it.
  useEffect(() => () => onAim(null), [onAim]);

  // A month's name sits over the first week that starts in it, when there is room for it.
  const months: { c: number; label: string }[] = [];
  columns.forEach((col, c) => {
    const first = new Date(
      start.getFullYear(),
      start.getMonth(),
      start.getDate() + c * 7,
    );
    const prev = new Date(
      first.getFullYear(),
      first.getMonth(),
      first.getDate() - 7,
    );
    if (c === 0 || first.getMonth() !== prev.getMonth())
      months.push({ c, label: fmtMonth(ymd(first)) });
  });
  const roomy = months.filter(
    (m, i) => !(m.c === 0 && months[i + 1] && months[i + 1].c < 3),
  );

  return (
    <div className="gs-view">
      <Part order={0} className="gs-grid">
        {/* The tooltip follows the pointer from square to square; a gap between squares keeps the last day. */}
        <div
          className="gs-heat"
          role="img"
          aria-label={`Contributions per day over ${WEEKS} weeks`}
          onPointerMove={(event) => {
            const square = (event.target as Element).closest?.<HTMLElement>(
              ".gs-sq[data-date]",
            );
            if (square) onAim(square);
          }}
          onPointerLeave={() => onAim(null)}
          onWheel={() => onAim(null)}
        >
          {roomy.map((m) => (
            <span
              key={m.c}
              className="gs-heat-month"
              style={{ gridColumn: m.c + 2 }}
            >
              {m.label}
            </span>
          ))}
          {[1, 3, 5].map((r) => (
            <span key={r} className="gs-heat-day" style={{ gridRow: r + 2 }}>
              {DAY_LETTERS[r]}
            </span>
          ))}
          {columns.map((col, c) =>
            col.map((p, r) =>
              p === null ? null : (
                <span
                  key={p.date}
                  className="gs-sq gs-pop"
                  data-level={level(p.total) ?? "none"}
                  data-today={p.today ? "true" : "false"}
                  data-out={view.holds(p.date) ? "false" : "true"}
                  data-aim={aim === p.date ? "true" : "false"}
                  data-date={p.date}
                  style={vars({
                    gridColumn: c + 2,
                    gridRow: r + 2,
                    "--j": c * 3 + r,
                  })}
                />
              ),
            ),
          )}
        </div>
        {/* The range's contributions large in the top corner; under them Pulse's four figures, evenly spaced down to the last row. */}
        <div className="gs-grid-figs">
          <span
            className="gs-hero gs-grid-hero"
            title={`Contributions ${view.words}`}
            style={vars({ "--chars": total.length })}
          >
            <Icon name="contributions" label="contributions" />
            <span
              className="gs-hero-num"
              aria-label={`${total} contributions ${view.words}`}
            >
              <SumText s={view.total} />
            </span>
          </span>
          <Figure
            icon="commits"
            value={<SumText s={view.commits} />}
            title={`Commits ${view.words}`}
          />
          <Figure
            icon="merged"
            value={<Count value={merged} />}
            title={`Pull requests merged ${view.words}`}
          />
          <Figure
            icon="stars"
            value={
              <Stars range={range} view={view} stats={stats} stars={stars} />
            }
            title={starsTitle(range, view, stars)}
          />
          <Figure
            icon="streak"
            value={<StreakValue st={st} />}
            title={STREAK_TITLE}
          />
        </div>
      </Part>
    </div>
  );
}

/** One day: its date, then its contributions beside their icon, or a dash while it is unread. */
function DayTip({ p }: { p: Point }) {
  return (
    <>
      <span className="gs-tip-date">{fmtWeekday(p.date)}</span>
      <span className="gs-tip-n">
        <Icon name="contributions" label="contributions" />
        {p.total === null ? (
          <span className="gs-dim">{DASH}</span>
        ) : (
          num(p.total)
        )}
      </span>
    </>
  );
}

// --- Ledger: the month in rows, against the month before ------------------------------

function LedgerRow({
  name,
  spark,
  lit,
  value,
  delta,
  title,
  deltaTitle,
}: {
  name: string;
  spark?: (number | null)[];
  lit?: boolean;
  value: ReactNode;
  delta?: string | null;
  title?: string;
  deltaTitle?: string;
}) {
  return (
    <div className="gs-row" title={title}>
      <span className="gs-row-name">{name}</span>
      <span>{spark ? <Spark values={spark} lit={lit} /> : null}</span>
      <span className="gs-row-value">{value}</span>
      {delta === undefined ? null : (
        <span className="gs-row-delta" title={delta ? deltaTitle : undefined}>
          {delta ?? ""}
        </span>
      )}
    </div>
  );
}

function Ledger({
  range,
  view,
  stats,
}: {
  range: RangeId;
  view: RangeView;
  stats: Stats;
}) {
  const merged = stats.counts?.[MERGED_KEY[range]]?.value;
  const prevKey = MERGED_PREV[range];
  const mergedPrev = prevKey ? stats.counts?.[prevKey]?.value : undefined;
  const before = view.prev;
  const mergedDelta =
    merged !== undefined && mergedPrev !== undefined
      ? change(
          { value: merged, partial: false },
          { value: mergedPrev, partial: false },
        )
      : null;
  // The range button names the span, so the rows need no heading; each change says what it compares on hover.
  const against = `Against the ${view.slots.length} days before`;
  return (
    <div className="gs-view">
      {/* Total has nothing before it to compare with, so its rows give the change column's room to the sparklines. */}
      <Part order={0}>
        <div className="gs-ledger" data-deltas={before ? "true" : "false"}>
          <LedgerRow
            name="Commits"
            spark={view.slots.map((s) => s.c)}
            lit
            value={<SumText s={view.commits} />}
            delta={before ? change(view.commits, before.commits) : undefined}
            title={`Commits ${view.words}`}
            deltaTitle={against}
          />
          <LedgerRow
            name="PRs and issues"
            spark={view.slots.map((s) => s.p)}
            value={<SumText s={view.opened} />}
            delta={before ? change(view.opened, before.opened) : undefined}
            title={`Pull requests and issues you opened ${view.words}`}
            deltaTitle={against}
          />
          <LedgerRow
            name="Merged"
            spark={view.slots.map((s) => s.m)}
            value={<Count value={merged} />}
            delta={before ? mergedDelta : undefined}
            title={`Pull requests merged ${view.words}`}
            deltaTitle={against}
          />
          <LedgerRow
            name="Open PRs"
            spark={view.slots.map((s) => s.o)}
            value={<Count value={stats.counts?.openPrs?.value} />}
            title="Pull requests open now; the line is how many were open at the end of each step"
          />
        </div>
      </Part>
    </div>
  );
}

// --- Repos: what the work is written in, and where it went last ------------------------

function Repos({ stats }: { stats: Stats }) {
  const top = stats.languages.slice(0, 3);
  const rest = stats.languages.slice(3).reduce((n, [, c]) => n + c, 0);
  const since = stats.createdAt
    ? new Date(stats.createdAt).getFullYear()
    : null;
  const pieces: [string, number][] = rest > 0 ? [...top, ["Other", rest]] : top;
  const total = pieces.reduce((n, [, c]) => n + c, 0) || 1;
  // No headings: the colored bar and its key name the languages, and each row's age says it was pushed.
  // The key names the top three on one line; the rest is the bar's last piece, named on hover.
  return (
    <div className="gs-view">
      <Part order={0}>
        <div
          className="gs-lang"
          role="img"
          aria-label={`Languages by repository: ${pieces.map(([name, n]) => `${name} ${n}`).join(", ")}`}
        >
          {pieces.map(([name, n], j) => (
            <span
              key={name}
              className={`gs-widen gs-c${j}`}
              style={vars({ flexGrow: n, flexBasis: 0, "--j": j })}
              title={`${name}: ${n} of ${total} repositories`}
            />
          ))}
        </div>
      </Part>
      <Part order={1} className="gs-key">
        {top.map(([name, n], j) => (
          <span key={name} className="gs-key-item">
            <i className={`gs-c${j}`} />
            <span className="gs-key-name">{name}</span>
            <span className="gs-key-n">{Math.round((n / total) * 100)}%</span>
          </span>
        ))}
      </Part>
      <Part order={2} className="gs-rows">
        {stats.recent.slice(0, 3).map((r) => (
          <div
            key={r.name}
            className="gs-repo"
            title={`${r.name}${r.private ? " (private)" : ""}${r.pushedAt ? `, pushed ${ago(r.pushedAt)} ago` : ""}`}
          >
            <span className="gs-repo-name">{r.name}</span>
            <span className="gs-repo-lang">{r.language ?? ""}</span>
            <span className="gs-repo-age">{ago(r.pushedAt)}</span>
          </div>
        ))}
      </Part>
      <Part
        order={3}
        className="gs-facts"
        title={since ? `On GitHub since ${since}` : undefined}
      >
        <span>
          <b>
            <SubtleNumber value={num(stats.owned)} rank={stats.owned} />
          </b>{" "}
          repos
        </span>
        <span>
          <b>
            <SubtleNumber value={num(stats.stars)} rank={stats.stars} />
          </b>{" "}
          stars
        </span>
        <span>
          <b>
            <SubtleNumber value={num(stats.forks)} rank={stats.forks} />
          </b>{" "}
          forks
        </span>
        <span>
          <b>
            <SubtleNumber value={num(stats.followers)} rank={stats.followers} />
          </b>{" "}
          followers
        </span>
      </Part>
    </div>
  );
}

// --- the panel ---------------------------------------------------------------------

export default function Panel({ store, rail, integrations }: PanelProps) {
  const [data, setData] = useState<Data | null>(null);
  const [variant, setVariant] = useState<Variant>("pulse");
  // Total first: the panel counts everything it can read until another range is picked.
  const [range, setRange] = useState<RangeId>("total");
  const [aim, setAim] = useState<HTMLElement | null>(null);
  useMinute();

  const [line, setLine] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    void Promise.all([store.get("variant"), store.get("range")]).then(
      ([v, r]) => {
        if (live) {
          if (isVariant(v)) setVariant(v);
          if (isRange(r)) setRange(r);
        }
      },
    );
    return () => {
      live = false;
    };
  }, [store]);
  useEffect(() => {
    let live = true;
    let timer: ReturnType<typeof setTimeout>;
    async function refresh() {
      try {
        const next = await activity(integrations, () => live);
        if (live) {
          setData(next);
          setLine(null);
        }
      } catch (error) {
        if (live) {
          setData(null);
          setLine(
            error instanceof Error && error.message === "refused"
              ? "Allow GitHub reads to see activity."
              : "GitHub activity unavailable. Retrying in five minutes.",
          );
        }
      }
      if (live) timer = setTimeout(refresh, 300000);
    }
    void refresh();
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [integrations]);
  const { stats, days, hours } = data ?? { days: {} };
  const stars = undefined;
  const openNow = stats?.counts?.openPrs?.value;
  const points = series(days, openNow);
  const today = points[points.length - 1];
  const st = streak(points);

  useEffect(() => {
    if (!stats) {
      rail?.summarize(null);
      return;
    }
    const parts: PanelSummaryPart[] = [];
    if (today.total !== null) parts.push({ text: `${num(today.total)} today` });
    if (st.value > 0)
      parts.push({ text: `${st.value}${st.partial ? "+" : ""}d streak` });
    rail?.summarize(parts.length ? parts : null);
  }, [rail, stats, today.total, st.value, st.partial]);

  const keep = (key: "variant" | "range", value: string) =>
    void store
      .set(key, value)

      .catch(() => undefined);
  const chooseView = (id: string) => {
    if (!isVariant(id)) return;
    setVariant(id);
    keep("variant", id);
  };
  const chooseRange = (id: string) => {
    if (!isRange(id)) return;
    setRange(id);
    keep("range", id);
  };

  const aimed = aim
    ? (points.find((p) => p.date === aim.dataset.date) ?? null)
    : null;

  return (
    <Fit
      over={
        <Tip anchor={aimed ? aim : null}>
          {aimed ? <DayTip p={aimed} /> : null}
        </Tip>
      }
    >
      <div className="gs">
        <style>{motionCss}</style>
        <style>{styles}</style>
        {!stats ? (
          <Empty>{line ?? "Reading GitHub"}</Empty>
        ) : (
          <>
            <Controls
              views={VARIANTS}
              ranges={RANGES}
              view={variant}
              range={range}
              rangeOff={variant === "repos" ? RANGE_OFF : null}
              onView={chooseView}
              onRange={chooseRange}
            />
            <ViewSwap
              view={pageOf(variant, range)}
              render={(page) => {
                // The page leaving keeps its own range, so it never redraws for the new one as it goes.
                const [v, r] = fromPage(page);
                if (v === "repos") return <Repos stats={stats} />;
                const view = rangeView(
                  r,
                  days,
                  hours ?? {},
                  undefined,
                  openNow,
                );
                if (r === "total" && data) {
                  view.commits = { value: data.totals.c, partial: false };
                  view.opened = { value: data.totals.p, partial: false };
                  view.total = {
                    value: data.totals.c + data.totals.p,
                    partial: false,
                  };
                  view.words = "in total";
                }
                if (v === "grid")
                  return (
                    <Grid
                      range={r}
                      view={view}
                      points={points}
                      stats={stats}
                      stars={stars}
                      aim={aimed?.date ?? null}
                      onAim={setAim}
                    />
                  );
                if (v === "ledger")
                  return <Ledger range={r} view={view} stats={stats} />;
                return (
                  <Pulse
                    range={r}
                    view={view}
                    points={points}
                    stats={stats}
                    stars={stars}
                  />
                );
              }}
            />
            <Fold open={line !== null}>
              <span className="gs-note">{line}</span>
            </Fold>
          </>
        )}
      </div>
    </Fit>
  );
}
