// The clinic schedule lives in Tockify. Its embed widget is a cross-origin
// iframe whose registration buttons open new windows, which we can't change
// from here — so we read the same calendar from Tockify's public ICS feed and
// render it natively instead.

const FEED_URL = "https://tockify.com/api/feeds/ics/travelclinics";

export type Clinic = {
  id: string;
  title: string;
  start: string; // ISO date (no time) or ISO datetime
  /**
   * First day of the clinic as a plain YYYY-MM-DD in the calendar's own
   * timezone. `start` keeps the raw instant for schema.org; this is what the
   * page shows, because a 7pm Eastern clinic is exported as midnight UTC the
   * next day and would otherwise read as the wrong date.
   */
  date: string;
  /** Last day of the clinic, inclusive. Same as date for single-day clinics. */
  end: string;
  allDay: boolean;
  blurb: string;
  image: string | null;
  /** Where the registration button should go, already resolved for this site. */
  registerHref: string | null;
  registerLabel: string;
  /** True when registerHref leaves this site. */
  external: boolean;
  /** Every product this clinic sells is unavailable. */
  soldOut: boolean;
  /**
   * A closed event -- an invitational or a partner camp -- rather than one
   * whose registration has simply not opened yet. Both states have no
   * registration link, so the difference cannot be inferred from the link
   * alone: most clinics on the calendar are future dates waiting on products,
   * and labelling those "invite only" would be wrong. Set per clinic.
   */
  inviteOnly?: boolean;
};

const OUR_HOSTS = new Set(["highlevelthrowing.com", "www.highlevelthrowing.com", "high-level-throwing.myshopify.com"]);

/**
 * Stop-gaps for clinics whose Tockify entry has not caught up with reality.
 * Keyed by `YYYY-MM-DD|Title` as the schedule renders them. Delete an entry
 * once the calendar says the right thing on its own.
 *
 * The key is the calendar's own wording, so renaming an event in Tockify
 * breaks its entry here the moment it is saved — the card quietly loses
 * whatever the override gave it, and nothing errors, because a key that
 * matches nothing simply does nothing. The December 2026 Colorado clinic did
 * exactly this when it went from "Littleton, CO" to "Denver, CO". Check the
 * feed's SUMMARY before trusting a key.
 */
/**
 * Clinics in the feed that should not be listed on this site.
 *
 * Keyed `YYYY-MM-DD|Title` against the feed's own SUMMARY, exactly as
 * OVERRIDES is — so renaming the Tockify event silently stops the entry
 * matching, and it reappears. The Tockify calendar is the real source; this
 * only hides a date here when removing it there is not wanted or not possible.
 */
const HIDDEN = new Set<string>([
  // Taken off the schedule on 2026-11-05.
  "2027-02-17|Worcester, MA",
  // Cancelled 2026-11-16. Austin is refunding every registration; the five
  // session products are DRAFT in Shopify so nothing can be bought.
  "2026-12-29|Beaufort, SC",
]);

const OVERRIDES: Record<
  string,
  {
    blurb?: string;
    image?: string;
    registerHref?: string;
    registerLabel?: string;
    /**
     * Corrects the dates the feed reports. The key is still built from the
     * feed's own date, so changing these does not move the entry's key -- but
     * HIDDEN is matched after the override is applied, so a hidden clinic whose
     * date is corrected here must be keyed on the corrected date.
     */
    date?: string;
    end?: string;
    /** Marks the clinic as a closed invitational. See Clinic.inviteOnly. */
    inviteOnly?: boolean;
  }
> = {
  // Registration is open and the calendar now carries the button, but its
  // preview text still reads "Registration opens soon!" beside it, and its
  // artwork is the placeholder rather than the clinic's own flyer.
  // A USA Softball High Performance Program camp at the Jackie Robinson
  // Training Center, not a public clinic -- athletes are selected by USA
  // Softball, so the card states that rather than leaving a bare date that
  // reads as "registration not open yet".
  "2026-12-03|High Level Throwing x USA Softball HPP Event": {
    inviteOnly: true,
  },
  "2026-12-16|Fort Lauderdale, FL": {
    blurb: "Registration is open!",
    image: "/images/clinic-fort-lauderdale-2026.jpg",
  },
  // Tracy's calendar entry still reads "Registration opens soon!" and carries
  // no register link, so the clinic listed on /clinics with no way to book it.
  // Registration is in fact open: all five sessions and the coach access pass
  // are live products and were returning 200 when this was added.
  //
  // The href is deliberately our own page rather than the Shopify one. That
  // page was copied from the January clinic, so every button on it still sells
  // a January handle that 404s; the embed proxy rewrites those to the real
  // December products (see PAGE_LINK_FIXES in the embed route). Sending people
  // to Shopify directly would hand them five dead buttons.
  // Same as Tracy: the calendar still reads "Registration opens soon!" and
  // carries no link, while all four sessions and the coach pass are live.
  // The href is our own page — the Shopify one sells Lebanon products.
  // Calendar still reads "Registration opens soon!" with no link while all
  // four sessions and the coach pass are live, so the card would show with
  // nothing to click. Key verified against the feed's SUMMARY on 2026-10-31.
  "2026-12-12|Denver, CO": {
    blurb: "Registration is open!",
    // The Tockify event still carries the old white flyer; this is the current
    // one. Overriding here beats waiting on the calendar, and the clinic page
    // serves the same file.
    image: "/images/clinic-denver-2026.jpg",
    registerHref: "/pages/high-level-throwing-clinic-littleton-co-2026",
    registerLabel: "Athlete & Coach Registration",
  },
  // Calendar reads "Registration opens soon!" with no link while all four
  // sessions and the coach pass are live. Key checked against the feed's
  // SUMMARY, which reads "New Albany, IN".
  // Key checked against the feed's SUMMARY, which reads "Warminster, PA".
  // Seven sessions across Jan 22-24; the two private team sessions are listed
  // closed, so only five plus the coach pass are sold.
  // Feed reads "Newtown, PA" and spans Nov 14-16; one open session is sold.
  "2026-11-14|Newtown, PA": {
    blurb: "Registration is open!",
    registerHref: "/pages/high-level-throwing-clinic-newtown-pa-november-2026",
    registerLabel: "Athlete & Coach Registration",
  },
  "2027-01-22|Warminster, PA": {
    blurb: "Registration is open!",
    registerHref: "/pages/high-level-throwing-clinic-warminster-pa-january-2027",
    registerLabel: "Athlete & Coach Registration",
  },
  // The Tockify event is still a single all-day entry on the 14th. A bonus
  // session was added on Saturday the 13th, so the clinic runs across both
  // days; correct the dates here until the calendar entry itself is updated.
  "2027-02-14|New Albany, IN": {
    blurb: "Registration is open!",
    registerHref: "/pages/high-level-throwing-clinic-new-albany-in-february-2027",
    registerLabel: "Athlete & Coach Registration",
    date: "2027-02-13",
    end: "2027-02-14",
    // Tockify still serves the original flyer, which reads "February, 14th
    // 2027". This copy carries the corrected two-day date.
    image: "/images/clinic-new-albany-2027.jpg",
  },
  "2026-12-05|Tracy, CA": {
    blurb: "Registration is open!",
    registerHref: "/pages/high-level-throwing-clinic-tracy-ca-december-2026",
    registerLabel: "Athlete & Coach Registration",
  },
};

function unescapeText(value: string): string {
  return value
    .replace(/\\n/gi, "\n")
    .replace(/\\,/g, ",")
    .replace(/\\;/g, ";")
    .replace(/\\\\/g, "\\")
    .trim();
}

/** ICS folds long lines by starting the continuation with a space or tab. */
function unfold(raw: string): string {
  return raw.replace(/\r\n/g, "\n").replace(/\n[ \t]/g, "");
}

function field(block: string, name: string): { params: string; value: string } | null {
  const match = block.match(new RegExp(`^${name}([^:\\n]*):(.*)$`, "m"));
  if (!match) return null;
  return { params: match[1] ?? "", value: match[2] ?? "" };
}

/** The timezone the calendar is kept in; every event time is relative to it. */
function calendarTimeZone(raw: string): string {
  return field(raw.split("BEGIN:VEVENT")[0], "X-WR-TIMEZONE")?.value.trim() || "America/New_York";
}

/** The plain calendar date an instant falls on in the given timezone. */
function calendarDate(iso: string, timeZone: string): string {
  if (!iso.includes("T")) return iso.slice(0, 10);
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso.slice(0, 10);
  // en-CA formats as YYYY-MM-DD, which is what we want to compare and store.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(parsed);
}

function parseDate(block: string, name: "DTSTART" | "DTEND"): { start: string; allDay: boolean } | null {
  const raw = field(block, name);
  if (!raw) return null;
  const value = raw.value.trim();
  const dateOnly = value.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (dateOnly) {
    return { start: `${dateOnly[1]}-${dateOnly[2]}-${dateOnly[3]}`, allDay: true };
  }
  const withTime = value.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/);
  if (withTime) {
    const [, y, m, d, hh, mm, ss, z] = withTime;
    return { start: `${y}-${m}-${d}T${hh}:${mm}:${ss}${z ? "Z" : ""}`, allDay: false };
  }
  return null;
}

const SIXFOUR3_HOSTS = new Set(["bookings.sixfour3.com", "sixfour3.com", "www.sixfour3.com"]);
const SIXFOUR3_REGISTRATION = "https://sixfour3.base44.app/camps-events/high-level-throwing";

function resolveRegistration(block: string): Pick<Clinic, "registerHref" | "registerLabel" | "external"> {
  const promo = field(block, "X-TKF-PROMOTION-BUTTON");
  const href = promo?.value.trim();
  if (!href) {
    return { registerHref: null, registerLabel: "", external: false };
  }

  const labelMatch = promo?.params.match(/label=([^;:]+)/);
  const label = labelMatch ? unescapeText(labelMatch[1]) : "Register";

  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return { registerHref: null, registerLabel: "", external: false };
  }

  // Links back to our own site become in-site paths so they open in place.
  if (OUR_HOSTS.has(url.hostname)) {
    return { registerHref: url.pathname + url.search, registerLabel: label, external: false };
  }

  /* SixFour3 moved their registration off bookings.sixfour3.com, where the
     calendar's buttons still point, onto a single High Level Throwing page.
     Rewriting by host rather than listing each clinic means the clinics added
     to Tockify after this keep working without another edit here. Remove once
     the calendar's own buttons are updated. */
  if (SIXFOUR3_HOSTS.has(url.hostname)) {
    return { registerHref: SIXFOUR3_REGISTRATION, registerLabel: label, external: true };
  }

  return { registerHref: url.toString(), registerLabel: label, external: true };
}

export async function getClinics(): Promise<Clinic[]> {
  let raw: string;
  try {
    // Five minutes, not thirty: the calendar is edited in Tockify and the change
    // is expected on the site straight away, so a long window reads as broken.
    const res = await fetch(FEED_URL, { next: { revalidate: 300 } });
    if (!res.ok) return [];
    raw = unfold(await res.text());
  } catch {
    return [];
  }

  const timeZone = calendarTimeZone(raw);
  const blocks = raw.match(/BEGIN:VEVENT([\s\S]*?)END:VEVENT/g) ?? [];
  const clinics: Clinic[] = [];

  for (const block of blocks) {
    const when = parseDate(block, "DTSTART");
    const summary = field(block, "SUMMARY");
    if (!when || !summary) continue;

    const date = calendarDate(when.start, timeZone);

    // ICS end dates are exclusive for all-day events, so step back a day to get
    // the last day the clinic actually runs.
    const rawEnd = parseDate(block, "DTEND");
    let end = date;
    if (rawEnd) {
      const endDay = new Date(`${calendarDate(rawEnd.start, timeZone)}T00:00:00`);
      if (when.allDay) endDay.setDate(endDay.getDate() - 1);
      const iso = `${endDay.getFullYear()}-${String(endDay.getMonth() + 1).padStart(2, "0")}-${String(
        endDay.getDate()
      ).padStart(2, "0")}`;
      if (iso > date) end = iso;
    }

    // Tockify hands out its largest render (scaled_896/scaled_1024, ~100-210KB
    // each). The cards are square and at most ~380px wide, so scaled_512 is
    // already retina-sharp and roughly half the bytes. The variant is part of
    // the filename, and Tockify serves every size, so this is a safe rewrite;
    // an unrecognised filename is left alone.
    const rawImage = field(block, "X-TKF-FEATURED-IMAGE")?.value.trim() || null;
    const image = rawImage
      ? rawImage.replace(/\/scaled_(?:1024|896|768|640)\.(jpg|jpeg|png|webp)$/i, "/scaled_512.$1")
      : null;
    const blurb = unescapeText(
      field(block, "X-TKF-CUSTOM-PREVIEW")?.value ?? field(block, "DESCRIPTION")?.value ?? ""
    );

    const title = unescapeText(summary.value).replace(/^High Level Throwing\s*[-–]\s*/i, "");
    const override = OVERRIDES[`${date}|${title}`];

    clinics.push({
      id: field(block, "UID")?.value.trim() || `${when.start}-${summary.value}`,
      title,
      // A corrected date has to move `start` too: it is what the schedule's
      // Event schema publishes as startDate, so leaving it on the feed's value
      // would tell Google a different date from the one on the card.
      start: override?.date ?? when.start,
      date: override?.date ?? date,
      end: override?.end ?? end,
      allDay: when.allDay,
      blurb: override?.blurb ?? blurb,
      image: override?.image ?? image,
      soldOut: false,
      ...(override?.inviteOnly ? { inviteOnly: true } : {}),
      ...resolveRegistration(block),
      ...(override?.registerHref
        ? { registerHref: override.registerHref, registerLabel: override.registerLabel ?? "Register", external: false }
        : {}),
    });
  }

  // Drop anything that has already happened, then show the soonest first.
  // Compared as plain calendar dates so a clinic stays listed on its own day.
  const today = calendarDate(new Date().toISOString(), timeZone);
  return clinics
    .filter((c) => c.end >= today && !HIDDEN.has(`${c.date}|${c.title}`))
    .sort((a, b) => a.date.localeCompare(b.date));
}

// All-day feed dates carry no timezone, so parse them as plain calendar dates
// to avoid the day shifting backwards for viewers behind UTC.
function asLocalDate(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function formatClinicDate(clinic: Clinic): string {
  const start = asLocalDate(clinic.date);
  const opts: Intl.DateTimeFormatOptions = {
    weekday: "short",
    month: "short",
    day: "numeric",
  };

  if (clinic.end === clinic.date) {
    return start.toLocaleDateString("en-US", { ...opts, year: "numeric" });
  }

  // Multi-day clinics read as a range, the way the calendar shows them:
  // "Fri, Nov 6 – Sun, Nov 8, 2026", dropping the repeated month within one.
  const end = asLocalDate(clinic.end);
  const sameMonth = start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear();
  const endLabel = sameMonth
    ? `${end.toLocaleDateString("en-US", { weekday: "short" })} ${end.getDate()}`
    : end.toLocaleDateString("en-US", opts);
  return `${start.toLocaleDateString("en-US", opts)} – ${endLabel}, ${end.getFullYear()}`;
}
