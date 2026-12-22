import { NextResponse } from "next/server";

/**
 * Watchdog for the contact-form notification path.
 *
 * The contact form went 18 days without emailing anybody. FormSubmit answered
 * `success: "true"` on every submission and delivered nothing, so there was no
 * error to find -- 46 enquiries, several of them people trying to book clinics,
 * sat in Klaviyo unread. The fix put a Klaviyo flow in that path, but a flow can
 * fail the same silent way: Klaviyo accepts the event, and simply does not send.
 *
 * So this route does not trust the flow either. Every hour it compares what came
 * in against what went out, re-fires anything missing, and -- critically -- fails
 * loudly if mail is not actually being delivered. A failing Vercel cron raises an
 * alert through Vercel, which does not depend on Klaviyo working, so the alarm
 * survives the thing it is watching.
 */

const KLAVIYO = "https://a.klaviyo.com";
const REVISION = "2024-10-15";
const COMPANY_ID = "QP3GE9";

/** "Contact Form Submitted" — written by the contact form's server action. */
const METRIC_ENQUIRY = "UsYQzV";
/** "Contact Enquiry - Internal Alert" — the metric the notification flow listens on. */
const METRIC_ALERT = "SFkdr3";
/** Austin's own Klaviyo profile; the flow sends to the profile it triggers on. */
const OWNER_PROFILE = "01J55Y3C4ZF5EVE5SSZDT1D90W";
const OWNER_EMAIL = "austin@highlevelthrowing.com";

/** Overlaps the hourly schedule so an enquiry on a boundary is never skipped. */
const WINDOW_HOURS = 26;
/** Klaviyo can take a minute to send; anything newer than this is not yet late. */
const GRACE_MINUTES = 15;

type KEvent = {
  id: string;
  attributes: { datetime: string; event_properties?: Record<string, unknown> };
  relationships?: { profile?: { data?: { id?: string } | null } };
};
type KProfile = { id: string; attributes: { email?: string | null } };

async function klaviyoGet(
  path: string,
  key: string
): Promise<{ events: KEvent[]; emailById: Map<string, string> }> {
  const events: KEvent[] = [];
  const emailById = new Map<string, string>();
  let url: string | null = `${KLAVIYO}${path}`;
  // Three pages is far more than an hour of enquiries ever produces; the cap is
  // here so a malformed cursor cannot spin this route forever.
  for (let page = 0; url && page < 3; page++) {
    const res: Response = await fetch(url, {
      headers: { Authorization: `Klaviyo-API-Key ${key}`, revision: REVISION },
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`klaviyo ${res.status} on ${path}`);
    const body = (await res.json()) as {
      data?: KEvent[];
      included?: KProfile[];
      links?: { next?: string | null };
    };
    events.push(...(body.data ?? []));
    for (const pr of body.included ?? []) {
      if (pr.attributes?.email) emailById.set(pr.id, pr.attributes.email);
    }
    url = body.links?.next ?? null;
  }
  return { events, emailById };
}

/**
 * The enquirer's address.
 *
 * Klaviyo stores it on the RELATED PROFILE, not in the event's properties, so
 * reading properties alone returns nothing for every genuine enquiry -- the
 * first version of this watchdog did exactly that and silently skipped all of
 * them, while passing a self-test whose fixture carried an email property real
 * enquiries do not have. The form now writes the address into properties too;
 * the profile remains the fallback for everything submitted before that.
 *
 * "redacted" is what Klaviyo leaves behind after a data-privacy deletion. It is
 * not an address, and treating it as one would re-heal the same ghost enquiry
 * every hour.
 */
type Resolved = { email: string; reason: "ok" | "deleted" | "unknown" };

function enquirerEmail(e: KEvent, emailById: Map<string, string>): Resolved {
  const fromProps = e.attributes.event_properties?.email;
  const raw =
    (typeof fromProps === "string" && fromProps) ||
    emailById.get(e.relationships?.profile?.data?.id ?? "") ||
    "";
  const email = raw.trim().toLowerCase();
  // A profile erased by a data-privacy deletion is *expected* to be unreadable.
  // Counting it as a fault made the watchdog return 500 every hour on a quiet
  // day where the only enquiry in the window happened to be a deleted one --
  // a false alarm, and a watchdog nobody believes is worse than none.
  if (email === "redacted") return { email: "", reason: "deleted" };
  if (!email || !email.includes("@")) return { email: "", reason: "unknown" };
  return { email, reason: "ok" };
}

function prop(e: KEvent, name: string): string {
  const v = e.attributes.event_properties?.[name];
  return typeof v === "string" ? v : "";
}

/** Re-raises the alert. unique_id is derived from the enquiry, so a repeat run is a no-op. */
async function refireAlert(e: KEvent, email: string): Promise<boolean> {
  const first = prop(e, "first_name");
  const last = prop(e, "last_name");
  const res = await fetch(`${KLAVIYO}/client/events/?company_id=${COMPANY_ID}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", revision: REVISION },
    body: JSON.stringify({
      data: {
        type: "event",
        attributes: {
          metric: {
            data: { type: "metric", attributes: { name: "Contact Enquiry - Internal Alert" } },
          },
          // Klaviyo de-duplicates on this, which is what makes the heal idempotent.
          unique_id: `heal-${e.id}`,
          properties: {
            enquirer_name: [first, last].filter(Boolean).join(" ") || "Website visitor",
            enquirer_email: email || "(not given)",
            enquirer_phone: prop(e, "phone") || "(not given)",
            enquiry_message:
              `(Recovered by the enquiry watchdog — the first alert did not go out.)\n\n` +
              (prop(e, "comment") || "(no message)"),
          },
          profile: { data: { type: "profile", attributes: { email: OWNER_EMAIL } } },
        },
      },
    }),
  });
  return res.ok;
}

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) {
    return new NextResponse("Forbidden", { status: 403 });
  }
  const key = process.env.KLAVIYO_PRIVATE_KEY;
  if (!key) {
    console.error("enquiry-watch: KLAVIYO_PRIVATE_KEY missing — cannot verify enquiry delivery");
    return NextResponse.json({ ok: false, reason: "no-api-key" }, { status: 500 });
  }

  const since = new Date(Date.now() - WINDOW_HOURS * 3600_000).toISOString();
  const q = (metric: string) =>
    `/api/events/?filter=and(equals(metric_id,"${metric}"),greater-than(datetime,${since}))` +
    `&sort=-datetime&page[size]=100&include=profile`;

  try {
    const [enquiryPage, alertPage] = await Promise.all([
      klaviyoGet(encodeURI(q(METRIC_ENQUIRY)), key),
      klaviyoGet(encodeURI(q(METRIC_ALERT)), key),
    ]);
    const enquiries = enquiryPage.events;
    const alerts = alertPage.events;

    // An enquiry is covered when an alert carrying the same address exists. Email
    // rather than timestamp: the alert is raised alongside the enquiry, but the
    // watchdog's own re-fires carry a later time and must still count as covered.
    const alerted = new Set(alerts.map((a) => prop(a, "enquirer_email").toLowerCase()).filter(Boolean));
    const cutoff = Date.now() - GRACE_MINUTES * 60_000;

    let unknownAddress = 0;
    let deletedProfiles = 0;
    const missing = enquiries.filter((e) => {
      const { email, reason } = enquirerEmail(e, enquiryPage.emailById);
      if (reason === "deleted") {
        deletedProfiles++;
        return false;
      }
      if (reason === "unknown") {
        unknownAddress++;
        return false;
      }
      if (alerted.has(email)) return false;
      return new Date(e.attributes.datetime).getTime() < cutoff;
    });

    let healed = 0;
    for (const e of missing) {
      const { email } = enquirerEmail(e, enquiryPage.emailById);
      if (await refireAlert(e, email)) healed++;
      console.error(
        `enquiry-watch: NO ALERT RAISED for ${email} at ${e.attributes.datetime} — re-fired`
      );
    }

    // Raising the event is not the same as the email arriving. If alerts were
    // raised in this window and Klaviyo delivered nothing to the owner, the flow
    // itself is broken -- the exact failure mode this watchdog exists for.
    const delivered = await klaviyoGet(
      encodeURI(
        `/api/events/?filter=and(equals(profile_id,"${OWNER_PROFILE}"),greater-than(datetime,${since}))` +
          `&sort=-datetime&page[size]=100`
      ),
      key
    );
    const receivedCount = delivered.events.length;
    const alertsDue = alerts.filter(
      (a) => new Date(a.attributes.datetime).getTime() < cutoff
    ).length;
    const deliveryBroken = alertsDue > 0 && receivedCount === 0;

    // Blind means enquiries arrived that this route cannot read -- the exact way
    // its first version failed. Deliberately deleted profiles are excluded: they
    // are known-unreadable, not evidence the reader is broken.
    const readable = enquiries.length - unknownAddress - deletedProfiles;
    const blind = unknownAddress > 0 && readable === 0;

    const summary = {
      ok: !deliveryBroken && !blind,
      windowHours: WINDOW_HOURS,
      enquiries: enquiries.length,
      unknownAddress,
      deletedProfiles,
      alertsRaised: alerts.length,
      missingAlerts: missing.length,
      healed,
      ownerEventsInWindow: receivedCount,
    };

    if (blind) {
      console.error(
        `enquiry-watch: BLIND — ${unknownAddress} enquiries with an unreadable address and none readable. ` +
          `Cannot tell whether alerts went out.`
      );
      return NextResponse.json(summary, { status: 500 });
    }

    if (deliveryBroken) {
      console.error(
        `enquiry-watch: DELIVERY BROKEN — ${alertsDue} alerts raised, nothing reached ${OWNER_EMAIL}. ` +
          `Contact enquiries are not being emailed.`
      );
      return NextResponse.json(summary, { status: 500 });
    }
    if (missing.length) {
      console.warn(`enquiry-watch: healed ${healed}/${missing.length} missing alerts`);
    }
    return NextResponse.json(summary);
  } catch (err) {
    // A throw here means the watchdog itself could not check. Fail the cron so
    // that shows up, rather than returning 200 and looking healthy.
    console.error("enquiry-watch: check failed —", err);
    return NextResponse.json({ ok: false, reason: String(err) }, { status: 500 });
  }
}
