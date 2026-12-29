import type { PanelProps } from "@infinitary/contracts";
import {
  type Stats,
  type Days,
  type Hours,
  lastDates,
  lastHours,
  ymd,
  hourStart,
  WINDOW_DAYS,
  parseYmd,
} from "./model";

type Repository = {
  name: string;
  language: string | null;
  pushed_at: string | null;
  stargazers_count: number;
  forks_count: number;
  private: boolean;
};
type Search = {
  total_count: number;
  incomplete_results: boolean;
  items: {
    commit?: { author: { date: string } };
    created_at?: string;
    pull_request?: { merged_at?: string };
  }[];
};
export async function activity(
  integrations: PanelProps["integrations"],
  active: () => boolean,
) {
  async function read<T>(path: string, fields: string[]): Promise<T> {
    if (!active()) throw Error();
    const answer = await integrations.call("github", "read", { path, fields });
    if (answer.refused) throw Error("refused");
    const result = JSON.parse(answer.text);
    if (result.ok === false || result.status >= 400) throw Error();
    return result.body ?? result;
  }
  const profile = await read<{
    login: string;
    followers: number;
    following: number;
    public_repos: number;
    created_at: string;
  }>("/user", [
    "login",
    "followers",
    "following",
    "public_repos",
    "created_at",
  ]);
  const { login } = profile;
  if (!login) throw Error();
  const repos: Repository[] = [];
  for (let page = 1; ; page++) {
    const batch = await read<Repository[]>(
      `/user/repos?affiliation=owner&sort=pushed&per_page=100&page=` + page,
      [
        "name",
        "language",
        "pushed_at",
        "stargazers_count",
        "forks_count",
        "private",
      ],
    );
    repos.push(...batch);
    if (batch.length < 100) break;
  }
  const languages = new Map<string, number>();
  for (const { language } of repos)
    if (language) languages.set(language, (languages.get(language) ?? 0) + 1);
  const now = new Date(),
    at = now.getTime(),
    dates = lastDates(WINDOW_DAYS, now),
    starts = lastHours(24, at);
  const days: Days = Object.fromEntries(dates.map((d) => [d, {}])),
    hours: Hours = Object.fromEntries(starts.map((h) => [h, {}]));
  const counts: NonNullable<Stats["counts"]> = {};
  const stats: Stats = {
    login,
    at,
    followers: profile.followers,
    following: profile.following,
    createdAt: profile.created_at,
    publicRepos: profile.public_repos,
    owned: repos.length,
    languages: [...languages].sort((a, b) => b[1] - a[1]),
    recent: repos
      .slice(0, 3)
      .map((r) => ({
        name: r.name,
        pushedAt: r.pushed_at,
        language: r.language,
        private: r.private,
        stars: r.stargazers_count,
      })),
    stars: repos.reduce((n, r) => n + r.stargazers_count, 0),
    forks: repos.reduce((n, r) => n + r.forks_count, 0),
    counts,
  };
  async function search(
    query: string,
    sort: string,
    field: string,
    kind = "issues",
  ) {
    const q = encodeURIComponent("author:" + login + query);
    const result = await read<Search>(
      "/search/" +
        kind +
        "?q=" +
        q +
        "&sort=" +
        sort +
        "&order=desc&per_page=100",
      ["total_count", "incomplete_results", "items." + field],
    );
    if (result.incomplete_results || !Number.isInteger(result.total_count))
      throw Error();
    return result;
  }
  const commits = await search(
    "",
    "author-date",
    "commit.author.date",
    "commits",
  );
  const issues = await search("", "created", "created_at");
  const merged = await search(
    " is:pr is:merged",
    "updated",
    "pull_request.merged_at",
  );
  const open = await search(" is:pr is:open", "created", "created_at");
  counts.openPrs = { at, value: open.total_count };
  counts.mergedAll = { at, value: merged.total_count };
  for (const [key, result] of [
    ["c", commits],
    ["p", issues],
    ["m", merged],
  ] as const) {
    const times = result.items.map((item) =>
      Date.parse(
        item.commit?.author.date ??
          item.pull_request?.merged_at ??
          item.created_at ??
          "",
      ),
    );
    if (!times.every(Number.isFinite)) throw Error();
    const cutoff =
      times.length === result.total_count
        ? -Infinity
        : key === "m"
          ? Infinity
          : Math.min(...times);
    for (const d of dates) if (parseYmd(d).getTime() > cutoff) days[d][key] = 0;
    for (const h of starts) if (h > cutoff) hours[h][key] = 0;
    for (const time of times) {
      const d = days[ymd(new Date(time))],
        h = hours[hourStart(time)];
      if (d?.[key] != null) d[key]++;
      if (h?.[key] != null) h[key]++;
    }
  }
  for (const [key, start, end] of [
    ["merged7", 7, 0],
    ["mergedPrev7", 14, 7],
    ["merged30", 30, 0],
    ["mergedPrev30", 60, 30],
  ] as const) {
    const span = dates.slice(-start, end ? -end : undefined);
    if (span.every((d) => days[d].m != null))
      counts[key] = { at, value: span.reduce((n, d) => n + days[d].m!, 0) };
  }
  if (starts.every((h) => hours[h].m != null))
    counts.merged24 = {
      at,
      value: starts.reduce((n, h) => n + hours[h].m!, 0),
    };
  return {
    stats,
    days,
    hours,
    totals: { c: commits.total_count, p: issues.total_count },
  };
}
