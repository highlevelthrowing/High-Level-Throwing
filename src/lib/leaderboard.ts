/**
 * Server-side read of the velocity leaderboard.
 *
 * The widget fetches this itself, but only once React has hydrated -- it is
 * loaded `afterInteractive` because it writes into a div React owns, and
 * running it earlier lets hydration clobber the rows it injected. That ordering
 * costs a phone the whole hydration pass (608KB of JS) plus three API round
 * trips before a single row appears.
 *
 * So the first page of rows is fetched here instead and rendered into the same
 * container. The widget still takes over when it loads -- it replaces the
 * container's innerHTML -- but by then the visitor has been reading the
 * leaderboard for seconds.
 */

export const LEADERBOARD_HOST = "https://highlevelthrowingleaderboard.com";

/**
 * The API silently caps `limit` at 100: asking for 250 returns 100 and reports
 * the true total in `pagination`. The widget is pinned to the same number so
 * the server-rendered rows and the widget's first render are identical and the
 * handover is invisible. Anything beyond 100 stays behind "Load More", exactly
 * as it does today.
 */
export const LEADERBOARD_LIMIT = 100;

export type Athlete = {
  _id: string;
  name: string;
  age: number;
  schoolYear: string | null;
  state: string | null;
  organization: string | null;
  velocity: number;
  throwingArm: string;
  sport: string;
  tags?: string[] | null;
  isProAthlete?: boolean;
};

export type PillColor = { bg?: string; text?: string };

export type LeaderboardData = {
  athletes: Athlete[];
  total: number;
  pillColors: Record<string, PillColor>;
};

/** Mirrors the widget's own defaults so colours match before its settings land. */
export const DEFAULT_PILL: Record<string, Required<PillColor>> = {
  velocity: { bg: "#00ff00", text: "#000000" },
  baseball: { bg: "#dbeafe", text: "#1e40af" },
  softball: { bg: "#fce7f3", text: "#9d174d" },
  pro: { bg: "#e63946", text: "#ffffff" },
};

const HEX = /^#[0-9A-Fa-f]{6}$/;

/** Same guard the widget applies: anything that is not a plain hex is ignored. */
export function pillStyle(key: string, pillColors: Record<string, PillColor>): string {
  const fallback = DEFAULT_PILL[key] ?? DEFAULT_PILL.velocity;
  const c = pillColors[key] ?? fallback;
  const bg = typeof c.bg === "string" && HEX.test(c.bg) ? c.bg : fallback.bg;
  const text = typeof c.text === "string" && HEX.test(c.text) ? c.text : fallback.text;
  return `background:${bg};color:${text}`;
}

/** The widget's thresholds, kept identical so a row never changes badge on handover. */
export function badgeFile(velocity: number, sport: string): string | null {
  if (sport === "Baseball") {
    if (velocity >= 100) return "baseball-100mph.png";
    if (velocity >= 90) return "baseball-90mph.png";
    if (velocity >= 80) return "baseball-80mph.png";
    if (velocity >= 70) return "baseball-70mph.png";
    return null;
  }
  if (velocity >= 80) return "softball-80mph.png";
  if (velocity >= 70) return "softball-70mph.png";
  if (velocity >= 60) return "softball-60mph.png";
  if (velocity >= 50) return "softball-50mph.png";
  return null;
}

/**
 * Badges go out already routed through the image optimiser rather than as the
 * raw upstream PNGs, which are 204-315KB each for a 24x44 slot. The client-side
 * VelocityBadgeOptimizer does the same rewrite to the widget's own markup; doing
 * it here too means the first paint never pulls a full-size one.
 */
export function badgeSrc(file: string): string {
  const upstream = `${LEADERBOARD_HOST}/public/badges/${file}`;
  return `/_next/image?url=${encodeURIComponent(upstream)}&w=256&q=75`;
}

export const TAG_CLASS: Record<string, string> = {
  Elite: "vtw-tag-elite",
  "Pro Prospect": "vtw-tag-pro",
  "Recruit Ready": "vtw-tag-recruit",
};

/**
 * Never throws and never blocks the page. A failure here just means the widget
 * renders the leaderboard the way it always has -- slower, but not broken.
 */
export async function getLeaderboard(): Promise<LeaderboardData | null> {
  try {
    const [listRes, settingsRes] = await Promise.all([
      fetch(`${LEADERBOARD_HOST}/api/leaderboard?limit=${LEADERBOARD_LIMIT}&offset=0`, {
        // Five minutes: long enough that most visitors are served from the
        // cache, short enough that a new submission shows up quickly.
        next: { revalidate: 300 },
      }),
      fetch(`${LEADERBOARD_HOST}/api/settings/public`, { next: { revalidate: 3600 } }),
    ]);
    if (!listRes.ok) return null;

    const list = (await listRes.json()) as {
      data?: Athlete[];
      pagination?: { total?: number };
    };
    const athletes = list.data ?? [];
    if (!athletes.length) return null;

    let pillColors: Record<string, PillColor> = {};
    if (settingsRes.ok) {
      const s = (await settingsRes.json()) as { data?: { pillColors?: Record<string, PillColor> } };
      pillColors = s.data?.pillColors ?? {};
    }

    return { athletes, total: list.pagination?.total ?? athletes.length, pillColors };
  } catch {
    return null;
  }
}
