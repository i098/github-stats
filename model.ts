/** Days the panel looks back: sixteen weeks for the grid; the 30-day sums and their prior 30 fit inside. */
export const WINDOW_DAYS = 112;

/**
 * One local day: commits (`c`), pull requests plus issues opened (`p`), pull requests merged (`m`)
 * and pull requests open at the day's last second (`o`), each with when it was read (`ca`, `pa`,
 * `ma`, `oa`) and whether GitHub said its count was incomplete then (`ci`, `pi`, `mi`, `oi`).
 */
export type Day = {
  c?: number;
  ca?: number;
  ci?: boolean;
  p?: number;
  pa?: number;
  pi?: boolean;
  m?: number;
  ma?: number;
  mi?: boolean;
  o?: number;
  oa?: number;
  oi?: boolean;
};
export type Days = Record<string, Day>;

export type Repo = {
  name: string;
  language: string | null;
  pushedAt: string | null;
  stars: number;
  private: boolean;
};

export type Stats = {
  login: string;
  at: number;
  followers: number;
  following: number;
  publicRepos: number;
  createdAt: string | null;
  owned: number;
  stars: number;
  forks: number;
  languages: [string, number][];
  recent: Repo[];
  /** Search totals, each with when it was read; absent until read. */
  counts?: Partial<Record<CountKey, { value: number; at: number }>>;
};

export type CountKey =
  | "openPrs"
  | "mergedAll"
  | "merged30"
  | "mergedPrev30"
  | "merged7"
  | "mergedPrev7"
  | "merged24";

/** Local hours by the moment each starts, for the Day range: the same fields as a day. */
export type Hours = Record<string, Day>;

/**
 * Everything before the oldest day the panel holds, read as two search totals, so Total counts all
 * time without reading each older day. The panel keeps every day it reads from `from` on.
 */
export type History = { from: string; c: number; p: number; at: number };

/**
 * GitHub's own contribution calendar, read from GraphQL contributionsCollection: every day with a
 * contribution and the all-time sum, which is the number the profile shows. It counts commits,
 * issues, pull requests, reviews, repository creations and private contributions together.
 */
export type Contrib = {
  login: string;
  at: number;
  total: number;
  /** Local date `YYYY-MM-DD` to contributions that day; days with none are absent. */
  days: Record<string, number>;
  /** When the years before this one were last read. */
  oldAt: number;
};

/**
 * Stars gained: each star on an owned repository with when it came, from GitHub's stargazer
 * timestamps (or, if unavailable, the repository's star events). `repos` is each repository's
 * count at the last profile read; stars before `from` are not kept.
 */
export type StarLog = {
  repos: Record<string, number>;
  log: { id: string; at: number }[];
  from: number;
  at: number;
  exact?: boolean;
};

/**
 * How the last run went. `at` is when it ran, `good` when the panel last read GitHub whole, `next`
 * when the next run checks. A run GitHub turned away or answered without its numbers leaves the
 * panel `behind`: it keeps the last good numbers and tries again at `until`, the reset time GitHub
 * named or a short back-off. `limited` and `error` are kept only to read statuses saved earlier.
 */
export type Status = {
  state: "ok" | "behind" | "waiting" | "refused" | "limited" | "error";
  text?: string;
  at: number;
  good?: number;
  next?: number;
  until?: number;
  fails?: number;
  /** When GitHub last asked the panel to slow down; filling in older numbers waits a while after. */
  limitedAt?: number;
};

export type Variant = "pulse" | "grid" | "ledger" | "repos";
export const isVariant = (value: unknown): value is Variant =>
  value === "pulse" ||
  value === "grid" ||
  value === "ledger" ||
  value === "repos";

const MIN = 60_000;
/**
 * How old each view lets its search totals and its profile get, so the server reads what is on
 * screen sooner and the rest at its slow pace. Today's counts feed every view and the collapsed
 * rail line, so they are not listed here.
 */
export const VIEW_NEEDS: Record<
  Variant,
  { countsMs: number; profileMs: number }
> = {
  pulse: { countsMs: 15 * MIN, profileMs: 30 * MIN },
  grid: { countsMs: 15 * MIN, profileMs: 30 * MIN },
  ledger: { countsMs: 15 * MIN, profileMs: 10 * MIN },
  repos: { countsMs: 30 * MIN, profileMs: 5 * MIN },
};

// --- ranges -----------------------------------------------------------------------

/** The range the contributions, commits, merged and stars figures cover. Total is everything. */
export type RangeId = "total" | "month" | "week" | "day";
export const RANGE_IDS: RangeId[] = ["total", "month", "week", "day"];
export const RANGE_LABELS: Record<RangeId, string> = {
  total: "Total",
  month: "Month",
  week: "Week",
  day: "Day",
};
export const RANGE_TITLES: Record<RangeId, string> = {
  total: "Everything GitHub holds",
  month: "Today and the 29 days before",
  week: "Today and the 6 days before",
  day: "The last 24 hours",
};
export const isRange = (value: unknown): value is RangeId =>
  typeof value === "string" && (RANGE_IDS as string[]).includes(value);

/** The merged total each range shows, and the span before it that the Ledger compares with. */
export const MERGED_KEY: Record<RangeId, CountKey> = {
  total: "mergedAll",
  month: "merged30",
  week: "merged7",
  day: "merged24",
};
export const MERGED_PREV: Partial<Record<RangeId, CountKey>> = {
  month: "mergedPrev30",
  week: "mergedPrev7",
};

/** The search totals a view shows for a range; the server keeps these fresher than the rest. */
export function shownCounts(view: Variant, range: RangeId): CountKey[] {
  const prev = MERGED_PREV[range];
  if (view === "pulse" || view === "grid") return [MERGED_KEY[range]];
  if (view === "ledger")
    return prev
      ? ["openPrs", MERGED_KEY[range], prev]
      : ["openPrs", MERGED_KEY[range]];
  return [];
}
export const VARIANTS: { id: Variant; label: string }[] = [
  { id: "pulse", label: "Pulse" },
  { id: "grid", label: "Grid" },
  { id: "ledger", label: "Ledger" },
  { id: "repos", label: "Repos" },
];

const pad = (n: number) => String(n).padStart(2, "0");

/** A local date as `YYYY-MM-DD`. */
export function ymd(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function parseYmd(value: string): Date {
  const [y, m, d] = value.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** The last `n` local dates, oldest first, ending today. */
export function lastDates(n: number, now = new Date()): string[] {
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--)
    out.push(
      ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)),
    );
  return out;
}

function offsetAt(date: Date): string {
  const minutes = -date.getTimezoneOffset();
  const sign = minutes >= 0 ? "+" : "-";
  const abs = Math.abs(minutes);
  return `${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}

/** A local day as a search range, with this computer's own offset at each end. */
export function dayRange(value: string): string {
  const start = parseYmd(value);
  const end = new Date(
    start.getFullYear(),
    start.getMonth(),
    start.getDate(),
    23,
    59,
    59,
  );
  return `${value}T00:00:00${offsetAt(start)}..${value}T23:59:59${offsetAt(end)}`;
}

/** Local days `from` through `to` as one search range. */
export function spanRange(from: string, to: string): string {
  return `${dayRange(from).split("..")[0]}..${dayRange(to).split("..")[1]}`;
}

/** The local date `n` days before today. */
export function daysAgo(n: number, now = new Date()): string {
  return ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() - n));
}

export const HOUR = 3600_000;

/** The moment the local hour holding `ms` began. */
export function hourStart(ms: number): number {
  const d = new Date(ms);
  d.setMinutes(0, 0, 0);
  return d.getTime();
}

/** The last `n` local hours by the moment each starts, oldest first, ending with this hour. */
export function lastHours(n: number, now = Date.now()): number[] {
  const end = hourStart(now);
  return Array.from({ length: n }, (_, i) => end - (n - 1 - i) * HOUR);
}

/** A moment as local time with this computer's offset, the form GitHub's search ranges take. */
export function localIso(ms: number): string {
  const d = new Date(ms);
  return `${ymd(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}${offsetAt(d)}`;
}

/** One local hour as a search range. */
export function hourRange(start: number): string {
  return `${localIso(start)}..${localIso(start + HOUR - 1000)}`;
}

/** The moment a local day ends. */
export function dayEnd(value: string): number {
  const start = parseYmd(value);
  return new Date(
    start.getFullYear(),
    start.getMonth(),
    start.getDate() + 1,
  ).getTime();
}

// --- figures ----------------------------------------------------------------------

/** One day's counts. `o` is the open pull requests at its end; today's is the open total now (`openNow`). */
export type Point = {
  date: string;
  total: number | null;
  c: number | null;
  p: number | null;
  m: number | null;
  o: number | null;
  today: boolean;
};

export function series(
  days: Days,
  openNow?: number,
  contrib?: Contrib,
  n = WINDOW_DAYS,
  now = new Date(),
): Point[] {
  return pointsOf(days, lastDates(n, now), now, openNow, contrib);
}

/** Every local date from `from` through today, oldest first. */
export function datesFrom(from: string, now = new Date()): string[] {
  const start = parseYmd(from);
  const n =
    Math.round((parseYmd(ymd(now)).getTime() - start.getTime()) / 86_400_000) +
    1;
  return n < 1 ? [ymd(now)] : lastDates(n, now);
}

export function pointsOf(
  days: Days,
  dates: string[],
  now = new Date(),
  openNow?: number,
  contrib?: Contrib,
): Point[] {
  const today = ymd(now);
  return dates.map((date) => {
    const day = days[date];
    const c = known(day?.c);
    const p = known(day?.p);
    const o = date === today ? (openNow ?? null) : known(day?.o);
    const total = contrib
      ? (contrib.days[date] ?? 0)
      : c !== null && p !== null
        ? c + p
        : null;
    return {
      date,
      c,
      p,
      m: known(day?.m),
      o,
      total,
      today: date === today,
    };
  });
}

/** A sum over known days, and whether any day in the span is still unread (then it is a floor, not the sum). */
export type Sum = { value: number; partial: boolean };

export function sum(
  points: Point[],
  pick: (p: Point) => number | null = (p) => p.total,
): Sum {
  let value = 0;
  let partial = false;
  for (const p of points) {
    const v = pick(p);
    if (v === null) partial = true;
    else value += v;
  }
  return { value, partial };
}

/**
 * Days in a row with something, counting back from today; a quiet today does not break it until
 * the day is over. It stops at an unread day too, and then says it may run longer.
 */
export function streak(points: Point[]): Sum {
  let i = points.length - 1;
  if (i >= 0 && points[i].today && points[i].c === 0) i--;
  let value = 0;
  for (; i >= 0; i--) {
    const t = points[i].c;
    if (t === null) return { value, partial: true };
    if (t === 0) return { value, partial: false };
    value++;
  }
  return { value, partial: points.length > 0 };
}

export function best(points: Point[]): Point | null {
  let top: Point | null = null;
  for (const p of points)
    if (p.total !== null && (top === null || p.total > (top.total ?? 0)))
      top = p;
  return top;
}

/** Four steps over the days that had something, as GitHub's own grid steps them. */
export function levels(
  points: Point[],
): (v: number | null) => 0 | 1 | 2 | 3 | 4 | null {
  const values = points
    .map((p) => p.total)
    .filter((v): v is number => v !== null && v > 0)
    .sort((a, b) => a - b);
  const q = (f: number) =>
    values[Math.min(values.length - 1, Math.floor(f * values.length))] ?? 0;
  const cuts = [q(0.25), q(0.5), q(0.75)];
  return (v) => {
    if (v === null) return null;
    if (v <= 0) return 0;
    if (v <= cuts[0]) return 1;
    if (v <= cuts[1]) return 2;
    if (v <= cuts[2]) return 3;
    return 4;
  };
}

/**
 * One bar of a range: an hour, a day, a week or a month, with its own counts and name. `m` is the
 * pull requests merged in it, `o` the pull requests open at its end.
 */
export type Slot = {
  key: string;
  c: number | null;
  p: number | null;
  total: number | null;
  m: number | null;
  o: number | null;
  now: boolean;
  title: string;
};

/**
 * One range of contributions: its bars, its sums, its words and where its axis starts. Total holds
 * everything: the days the panel keeps, by day up to two months, by week up to two years and by
 * month past that, plus the counts from before its oldest day.
 */
export type RangeView = {
  range: RangeId;
  slots: Slot[];
  commits: Sum;
  opened: Sum;
  total: Sum;
  /** The span before, for the Ledger: Month and Week only. */
  prev: { commits: Sum; opened: Sum } | null;
  /** After a figure: "since Oct 1", "in the last 30 days". */
  words: string;
  axis: [string, string];
  /** The first moment the range covers. */
  start: number;
  /** Whether a local day is inside the range, for the Grid. */
  holds: (date: string) => boolean;
};

const addSums = (a: Sum, b: Sum): Sum => ({
  value: a.value + b.value,
  partial: a.partial || b.partial,
});
const known = (v: number | undefined) => (typeof v === "number" ? v : null);

function slotOf(
  key: string,
  points: Point[],
  now: boolean,
  title: string,
): Slot {
  const c = sum(points, (p) => p.c);
  const p = sum(points, (q) => q.p);
  const t = sum(points, (q) => q.total);
  const m = sum(points, (q) => q.m);
  const whole = !c.partial && !p.partial;
  return {
    key,
    c: whole ? c.value : null,
    p: whole ? p.value : null,
    total: t.partial ? null : t.value,
    m: m.partial ? null : m.value,
    o: points[points.length - 1]?.o ?? null,
    now,
    title,
  };
}

function dayName(date: string): string {
  const d = parseYmd(date);
  return d.getFullYear() === new Date().getFullYear()
    ? fmtMonthDay(date)
    : `${fmtMonthDay(date)}, ${d.getFullYear()}`;
}

/** `openNow` is the pull requests open now: the open count of today and of this hour. */
export function rangeView(
  range: RangeId,
  days: Days,
  hours: Hours,
  history: History | undefined,
  openNow?: number,
  contrib?: Contrib,
  now = new Date(),
): RangeView {
  const today = ymd(now);
  const totals = (points: Point[]) => ({
    commits: sum(points, (p) => p.c),
    opened: sum(points, (p) => p.p),
  });

  if (range === "day") {
    const starts = lastHours(24, now.getTime());
    const points: Point[] = starts.map((h, i) => {
      const hour = hours[String(h)];
      const c = known(hour?.c);
      const p = known(hour?.p);
      const o = i === starts.length - 1 ? (openNow ?? null) : known(hour?.o);
      return {
        date: String(h),
        c,
        p,
        m: known(hour?.m),
        o,
        total: c !== null && p !== null ? c + p : null,
        today: false,
      };
    });
    const slots = points.map((pt, i) =>
      slotOf(pt.date, [pt], i === points.length - 1, hourTitle(starts[i], pt)),
    );
    const t = totals(points);
    return {
      range,
      slots,
      ...t,
      total: addSums(t.commits, t.opened),
      prev: null,
      words: "in the last 24 h",
      axis: ["24 h ago", "Now"],
      start: starts[0],
      holds: (date) => date >= ymd(new Date(starts[0])),
    };
  }

  if (range === "week" || range === "month") {
    const n = range === "week" ? 7 : 30;
    const dates = lastDates(n * 2, now);
    const points = pointsOf(days, dates.slice(n), now, openNow, contrib);
    const t = totals(points);
    const before = totals(pointsOf(days, dates.slice(0, n), now));
    return {
      range,
      slots: points.map((pt) => slotOf(pt.date, [pt], pt.today, dayTitle(pt))),
      ...t,
      total: sum(points, (p) => p.total),
      prev: before,
      words: `in the last ${n} days`,
      axis: [fmtMonthDay(points[0].date), "Today"],
      start: parseYmd(points[0].date).getTime(),
      holds: (date) => date >= points[0].date && date <= today,
    };
  }

  // Total: from the first day with anything, or from the oldest day kept when GitHub holds more before it.
  // With the counts from before it read, Total starts at their day; until then, at the oldest day kept.
  const held = Object.keys(days)
    .filter((d) => d <= today)
    .sort();
  const oldest = history ? history.from : (held[0] ?? today);
  const earlier = history ? history.c + history.p : 0;
  const all = pointsOf(days, datesFrom(oldest, now), now, openNow, contrib);
  const firstActive =
    earlier > 0
      ? 0
      : Math.max(
          0,
          all.findIndex((p) => (p.total ?? 0) > 0),
        );
  const points = all.slice(firstActive);
  const t = totals(points);
  const before: Sum = { value: history ? history.c : 0, partial: !history };
  const beforeP: Sum = { value: history ? history.p : 0, partial: !history };
  const commits = addSums(t.commits, before);
  const opened = addSums(t.opened, beforeP);
  const contributionTotal: Sum = contrib
    ? { value: contrib.total, partial: false }
    : addSums(commits, opened);
  const first = points[0]?.date ?? today;

  let slots: Slot[];
  if (points.length <= 62) {
    slots = points.map((pt) => slotOf(pt.date, [pt], pt.today, dayTitle(pt)));
  } else if (points.length <= 730) {
    // Weeks end today: the newest bar is the last seven days, and the oldest reaches the first day.
    const groups: Point[][] = [];
    for (let end = points.length; end > 0; end -= 7)
      groups.unshift(points.slice(Math.max(0, end - 7), end));
    slots = groups.map((g, i) =>
      slotOf(
        g[0].date,
        g,
        i === groups.length - 1,
        `Week of ${dayName(g[0].date)}: ${slotWords(g)}`,
      ),
    );
  } else {
    const byMonth = new Map<string, Point[]>();
    for (const pt of points) {
      const key = pt.date.slice(0, 7);
      byMonth.set(key, [...(byMonth.get(key) ?? []), pt]);
    }
    const months = [...byMonth.values()];
    slots = months.map((g, i) =>
      slotOf(
        g[0].date.slice(0, 7),
        g,
        i === months.length - 1,
        `${monthYear.format(parseYmd(g[0].date))}: ${slotWords(g)}`,
      ),
    );
  }
  return {
    range,
    slots,
    commits,
    opened,
    total: contributionTotal,
    prev: null,
    words: earlier > 0 ? "in total" : `since ${dayName(first)}`,
    axis: [earlier > 0 ? `Before ${dayName(first)}` : dayName(first), "Today"],
    start: parseYmd(first).getTime(),
    // All time: the quiet days before the first active one belong to it too.
    holds: (date) => date <= today,
  };
}

function slotWords(points: Point[]): string {
  const s = slotOf("", points, false, "");
  return s.total === null
    ? "not read yet"
    : `${num(s.total)} (${num(s.c ?? 0)} commits, ${num(s.p ?? 0)} pull requests and issues)`;
}

function hourTitle(start: number, p: Point): string {
  const words = `${clock.format(new Date(start))}–${clock.format(new Date(start + HOUR))}`;
  return p.total === null
    ? `${words}: not read yet`
    : `${words}: ${num(p.total)} (${num(p.c ?? 0)} commits, ${num(p.p ?? 0)} pull requests and issues)`;
}

/** Stars gained in a range: every star on Total, the ones that came since its start otherwise. */
export function starsIn(
  range: RangeId,
  start: number,
  stats: Stats,
  stars: StarLog | undefined,
): { value: number; partial: boolean; gained: boolean } | null {
  if (range === "total")
    return { value: stats.stars, partial: false, gained: false };
  if (!stars) return null;
  return {
    value: stars.log.filter((s) => s.at >= start).length,
    partial: stars.from > start,
    gained: true,
  };
}

// --- words ------------------------------------------------------------------------

const grouping = new Intl.NumberFormat("en-US");

export function num(value: number): string {
  return grouping.format(value);
}

/** A sum in words: a floor while days are still unread. */
export function sumText(s: Sum): string {
  return s.partial ? `≥${num(s.value)}` : num(s.value);
}

/** The change from one span to the one before, as a whole percent, or nothing when it cannot be said. */
export function change(now: Sum, before: Sum): string | null {
  if (now.partial || before.partial || before.value === 0) return null;
  const pct = Math.round(((now.value - before.value) / before.value) * 100);
  if (pct === 0) return "0%";
  return `${pct > 0 ? "+" : "−"}${Math.abs(pct)}%`;
}

const monthDay = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
});
const month = new Intl.DateTimeFormat("en-US", { month: "short" });
const weekday = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
});
const monthYear = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
});
const clock = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
});

export const fmtMonthDay = (date: string) => monthDay.format(parseYmd(date));
export const fmtMonth = (date: string) => month.format(parseYmd(date));
export const fmtWeekday = (date: string) => weekday.format(parseYmd(date));

export function ago(iso: string | null, now = Date.now()): string {
  if (!iso) return "";
  const ms = now - Date.parse(iso);
  if (!Number.isFinite(ms)) return "";
  const m = Math.max(0, Math.round(ms / 60_000));
  if (m < 60) return `${m}m`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h}h`;
  const d = Math.round(h / 24);
  if (d < 60) return `${d}d`;
  return `${Math.round(d / 30)}mo`;
}

export function dayTitle(p: Point): string {
  if (p.total === null) return `${fmtWeekday(p.date)}: not read yet`;
  return `${fmtWeekday(p.date)}: ${num(p.total)} (${num(p.c ?? 0)} commits, ${num(p.p ?? 0)} pull requests and issues)`;
}
