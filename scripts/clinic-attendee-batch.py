#!/usr/bin/env python3
"""Build the post-clinic follow-up cohort on a CLINIC-DATE-PASSED basis.

Why this exists
---------------
Adding a profile to Klaviyo list TWnQLb ("Clinic Attendees") is the trigger for
flow VpfWrG ("HLT Post-Clinic Follow-Up"), which has no profile filter and sends
email 1 immediately, then four more over 13 days. So a list add IS a send, and it
cannot be undone.

The 2026-10-17 and 2026-11-12 batches keyed on *registration* rather than on
whether the clinic had actually happened. Result: 37 of 39 Crystal Lake, IL
registrants and 7 of 7 Manteca, CA registrants received "Your two training guides
from the clinic" and "20% off the balls and bands you used at the clinic" days to
weeks BEFORE attending. This script keys on the clinic date instead.

Shopify credentials
-------------------
.env.local carries only a Storefront token, which cannot read orders or
customers. So this script does NOT fetch Shopify data. Feed it a JSON file
captured via the Shopify MCP (shop: high-level-throwing); see --help-input.
Everything downstream of that -- clinic date resolution, the attended filter,
list-membership exclusion, live consent re-check, and the add itself -- is here.

Default is a dry run. Nothing is sent without --commit.
"""

import argparse
import datetime as dt
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

LIST_ID = "TWnQLb"          # Clinic Attendees -> triggers flow VpfWrG
REVISION = "2026-07-15"
KLAVIYO = "https://a.klaviyo.com"

# Clinics that were CANCELLED. A cancelled clinic's date still passes, so the
# attended filter alone would happily mail its registrants "here are your
# training guides from the clinic" for an event that never happened. Match is a
# case-insensitive substring against the product title.
#
# Manteca, CA (2026-11-20/21) cancelled -- Austin, 2026-11-16: "don't send
# anything to them". 10 registrants, all PAID.
CANCELLED = [
    "hlt clinic - manteca, ca",
]


def is_cancelled(title):
    t = title.lower()
    return any(c in t for c in CANCELLED)

INPUT_DOC = """
--orders expects JSON of the shape:

{
  "products": [
    {"title": "HLT Clinic - Newtown, PA - Session 1: Sunday, November 15th @ ...",
     "createdAt": "2026-11-02T14:12:12Z"},
    ...
  ],
  "orders": [
    {"email": "someone@example.com",
     "createdAt": "2026-11-13T13:43:00Z",
     "lineItems": ["HLT Clinic - Newtown, PA - Session 1: Sunday, November 15th @ ..."]},
    ...
  ]
}

Capture it with the Shopify MCP:

  query { products(first: 100, query: "title:*HLT Clinic* AND created_at:>=<~6mo ago>",
                   sortKey: CREATED_AT, reverse: true) {
            nodes { title createdAt } } }

  query { orders(first: 50, query: "created_at:>=<window start>",
                 sortKey: CREATED_AT, reverse: true) {
            pageInfo { hasNextPage endCursor }
            nodes { createdAt customer { defaultEmailAddress { emailAddress } }
                    lineItems(first: 10) { nodes { title } } } } }

Paginate the orders with pageInfo/endCursor -- `first:` is capped at 50.
"""

_FULL_MONTHS = ["january", "february", "march", "april", "may", "june", "july",
                "august", "september", "october", "november", "december"]
MONTHS = {m: i for i, m in enumerate(_FULL_MONTHS, 1)}
# Abbreviated forms ("dec", "jan") resolve to the same month number as the
# full name. "may" has no distinct abbreviation so it is already covered.
MONTHS.update({m[:3]: i for i, m in enumerate(_FULL_MONTHS, 1)})
# September also appears as the 4-letter "sept" (e.g. "Sept 20th"), which the
# 3-letter rule above doesn't cover -- that silently dropped San Bernardino, CA
# (6 products, Sept 18 & 20, 2026) from every clinic flow with no warning.
MONTHS["sept"] = MONTHS["sep"]

# Matches "Sunday, November 15th", "Saturday, December 5th", "Saturday Dec 19th".
# The weekday/comma prefix is optional -- at least one Clovis, CA session title
# ("Saturday Dec 19th", no comma) omits it, and that silently dropped the whole
# clinic from the post-clinic batch with no warning (cost Clovis on 2026-12-23).
# The month also accepts the 3-letter abbreviation, not just the full name --
# "Dec 19th" previously matched nothing at all since only full names were in
# the alternation.
DATE_RE = re.compile(
    r"(?:(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)\s*,?\s+)?"
    r"(" + "|".join(sorted(MONTHS, key=len, reverse=True)) + r")\s+(\d{1,2})(?:st|nd|rd|th)?",
    re.IGNORECASE)


def clinic_location(title):
    """Everything up to the Session/Coach marker -- groups a clinic's products.

    "HLT Clinic - Newtown, PA - Session 1: ..."    -> "hlt clinic - newtown, pa"
    "HLT Clinic - Newtown, PA - Coach Access ..."  -> "hlt clinic - newtown, pa"
    "HLT Clinic - Tracy, CA Session 3: ..."        -> "hlt clinic - tracy, ca"
    """
    t = title.strip()
    t = re.split(r"\s*[-–]?\s*(?:Player\s+)?Session\b|\s*[-–]?\s*COACH\b|"
                 r"\s*[-–]?\s*Coach\s+Access\b", t, maxsplit=1,
                 flags=re.IGNORECASE)[0]
    return re.sub(r"\s*[-–]\s*$", "", t).strip().lower()


YEAR_RE = re.compile(r"\b(20\d{2})\b")


def resolve_date(title, created_at):
    """Clinic date from the title, with the year inferred from createdAt.

    Titles carry no year ("Saturday, January 23rd"), so we take the first
    occurrence of that month/day at or after the product's creation date. A
    clinic is always created before it runs, which makes this unambiguous:
    Newtown created 11-02 + "November 15th" -> 2026-11-15; Warminster created
    11-01 + "January 23rd" -> 2027-01-23.

    EXCEPT: when the title carries an explicit 4-digit year ("Des Moines, IA
    2026 Session 1"), that year wins outright instead of being inferred. A
    clinic booked far enough ahead has a created_at from the year before its
    own month/day -- e.g. Des Moines IA 2026, created 2025-08-12 for "August
    15th", satisfies `cand >= created` at year=2025 (Aug 15 2025 is after Aug
    12 2025) and silently returns the WRONG year despite the title saying
    2026 in plain text. Found 2026-12-28: 8 locations (Des Moines IA, Waco TX,
    Viera FL, Kent WA, Chino CA, Needham MA, Stallings NC, Indianapolis IN)
    were all mis-resolved a full year early this way, dropping every one of
    them out of the 2026 post-clinic cohort with no warning.

    Returns None for dateless titles (Coach Access), which inherit from their
    location group in build_cohort().
    """
    m = DATE_RE.search(title)
    if not m:
        return None
    month, day = MONTHS[m.group(1).lower()], int(m.group(2))
    ym = YEAR_RE.search(title)
    if ym:
        try:
            return dt.date(int(ym.group(1)), month, day)
        except ValueError:          # e.g. Feb 30 in a malformed title
            return None
    created = dt.datetime.fromisoformat(created_at.replace("Z", "+00:00")).date()
    for year in (created.year, created.year + 1):
        try:
            cand = dt.date(year, month, day)
        except ValueError:          # e.g. Feb 30 in a malformed title
            continue
        if cand >= created:
            return cand
    return None


def klaviyo_get(path, key):
    req = urllib.request.Request(KLAVIYO + path, headers={
        "Authorization": "Klaviyo-API-Key " + key,
        "revision": REVISION, "accept": "application/vnd.api+json"})
    return json.load(urllib.request.urlopen(req))


def list_members(key):
    """Every email currently in TWnQLb, so we never re-add (= re-send)."""
    out = set()
    path = ("/api/lists/%s/profiles?page%%5Bsize%%5D=100" % LIST_ID)
    while path:
        d = klaviyo_get(path, key)
        for p in d["data"]:
            em = (p["attributes"].get("email") or "").lower()
            if em:
                out.add(em)
        nxt = (d.get("links") or {}).get("next")
        path = nxt[len(KLAVIYO):] if nxt and nxt.startswith(KLAVIYO) else None
        time.sleep(0.4)
    return out


def live_consent(emails, key):
    """Live consent + suppression, re-read at the moment of sending.

    Cohorts are built from a snapshot. On the 2026-10-21 batch one profile had
    unsubscribed in the five days since the cohort was built; adding it back
    would have been a likely spam complaint. Never trust the snapshot.
    """
    out = {}
    emails = list(emails)
    for i in range(0, len(emails), 10):   # >10 per filter has returned HTTP 400
        chunk = emails[i:i + 10]
        flt = "any(email,[" + ",".join('"%s"' % e for e in chunk) + "])"
        qs = urllib.parse.urlencode({
            "filter": flt, "additional-fields[profile]": "subscriptions"})
        d = klaviyo_get("/api/profiles?" + qs, key)
        for p in d["data"]:
            a = p["attributes"]
            mk = ((a.get("subscriptions") or {}).get("email") or {}).get("marketing") or {}
            out[(a.get("email") or "").lower()] = {
                "id": p["id"],
                "consent": mk.get("consent"),
                "suppression": mk.get("suppression") or [],
            }
        time.sleep(2)
    return out


def build_cohort(doc, today, key, window_days):
    products, orders = doc["products"], doc["orders"]

    # Resolve each clinic product's date; dateless ones (Coach Access) inherit
    # the latest session date at the same location.
    by_title, by_loc = {}, {}
    for p in products:
        d = resolve_date(p["title"], p["createdAt"])
        by_title[p["title"]] = d
        if d:
            loc = clinic_location(p["title"])
            by_loc[loc] = max(d, by_loc.get(loc, d))
    unresolved = []
    for title, d in list(by_title.items()):
        if d is None:
            inherited = by_loc.get(clinic_location(title))
            by_title[title] = inherited
            if inherited is None:
                unresolved.append(title)

    cutoff = today - dt.timedelta(days=window_days)
    attended, premature, cancelled, skipped = {}, {}, {}, []
    for o in orders:
        em = (o.get("email") or "").lower()
        if not em:
            continue
        for title in o.get("lineItems", []):
            if "hlt clinic" not in title.lower():
                continue
            cd = by_title.get(title)
            if cd is None:
                skipped.append((em, title))
                continue
            rec = {"email": em, "clinic": title, "date": cd}
            if is_cancelled(title):
                cancelled.setdefault(em, rec)  # never mail, whatever the date
            elif cd < today:
                if cd >= cutoff:               # attended, and recent enough
                    attended.setdefault(em, rec)
            else:
                premature.setdefault(em, rec)  # clinic still upcoming

    # A cancelled clinic wins over everything: if someone appears both here and
    # as an attendee of another clinic, leaving them out is the safe error.
    for em in cancelled:
        attended.pop(em, None)
        premature.pop(em, None)
    return attended, premature, cancelled, skipped, unresolved


def main():
    ap = argparse.ArgumentParser(
        description="Post-clinic cohort, filtered to clinics that have ALREADY RUN.")
    ap.add_argument("--orders", help="JSON captured via the Shopify MCP")
    ap.add_argument("--commit", action="store_true",
                    help="actually add to TWnQLb (this SENDS email 1 immediately)")
    ap.add_argument("--window-days", type=int, default=21,
                    help="ignore clinics older than this many days (default 21); "
                         "guards against 'here are your clinic guides' reaching "
                         "someone who attended months ago")
    ap.add_argument("--today", help="override today's date (YYYY-MM-DD), for testing")
    ap.add_argument("--help-input", action="store_true", help="show the --orders format")
    args = ap.parse_args()

    if args.help_input:
        print(INPUT_DOC)
        return 0
    if not args.orders:
        ap.error("--orders is required (see --help-input)")

    key = os.environ.get("KLAVIYO_PRIVATE_KEY")
    if not key:
        print("KLAVIYO_PRIVATE_KEY not set -- source storefront/.env.local first",
              file=sys.stderr)
        return 2

    today = (dt.date.fromisoformat(args.today) if args.today
             else dt.datetime.now(dt.timezone.utc).date())
    doc = json.load(open(args.orders))

    attended, premature, cancelled, skipped, unresolved = build_cohort(
        doc, today, key, args.window_days)

    print("today %s | clinic products %d | orders %d | window %dd"
          % (today, len(doc["products"]), len(doc["orders"]), args.window_days))
    if cancelled:
        print("\ncancelled clinics -- EXCLUDED permanently, never mail these: %d"
              % len(cancelled))
        for r in sorted(cancelled.values(), key=lambda r: r["date"]):
            print("   %s  %s  %s"
                  % (r["date"], r["email"][:38].ljust(38), r["clinic"][:52]))
    if unresolved:
        print("\n!! %d product(s) with no resolvable clinic date -- NOT eligible, "
              "check the titles:" % len(unresolved))
        for t in unresolved[:10]:
            print("   ", t)
    if skipped:
        print("\n!! %d clinic line item(s) whose product was not in --orders "
              "products[]; widen the product query" % len(skipped))
        for em, t in skipped[:10]:
            print("   ", em, "|", t[:80])

    print("\nupcoming clinics -- EXCLUDED, these people have not attended yet: %d"
          % len(premature))
    for r in sorted(premature.values(), key=lambda r: r["date"])[:15]:
        print("   %s  %s  %s" % (r["date"], r["email"][:38].ljust(38), r["clinic"][:52]))

    if not attended:
        print("\nno attended registrants in window -- nothing to do")
        return 0

    members = list_members(key)
    fresh = {e: r for e, r in attended.items() if e not in members}
    print("\nattended in window %d | already in list (already sent) %d | new %d"
          % (len(attended), len(attended) - len(fresh), len(fresh)))
    if not fresh:
        print("everyone attended has already been sent -- nothing to do")
        return 0

    prof = live_consent(fresh.keys(), key)
    eligible, blocked = [], []
    for em, r in sorted(fresh.items(), key=lambda kv: kv[1]["date"]):
        p = prof.get(em)
        consent = p["consent"] if p else "NO PROFILE"
        supp = bool(p and p["suppression"])
        if consent == "SUBSCRIBED" and not supp:
            eligible.append((em, r, p["id"]))
        else:
            blocked.append((em, r, consent, supp))

    print("\nELIGIBLE -- attended, not yet sent, live SUBSCRIBED, not suppressed: %d"
          % len(eligible))
    for em, r, pid in eligible:
        print("   %s  %-38s %s" % (r["date"], em, r["clinic"][:50]))
    if blocked:
        print("\nBLOCKED on consent -- NOT added, these need Austin's decision: %d"
              % len(blocked))
        for em, r, consent, supp in blocked:
            print("   %s  %-38s %s%s"
                  % (r["date"], em, consent, " (suppressed)" if supp else ""))

    if not args.commit:
        print("\nDRY RUN. Re-run with --commit to add the %d eligible profile(s)."
              % len(eligible))
        print("A list add fires email 1 immediately and cannot be undone.")
        return 0

    body = {"data": [{"type": "profile", "id": pid} for _, _, pid in eligible]}
    req = urllib.request.Request(
        "%s/api/lists/%s/relationships/profiles" % (KLAVIYO, LIST_ID),
        data=json.dumps(body).encode(), method="POST",
        headers={"Authorization": "Klaviyo-API-Key " + key,
                 "revision": REVISION, "accept": "application/vnd.api+json",
                 "content-type": "application/json"})
    try:
        r = urllib.request.urlopen(req)
        print("\nadded %d profile(s) -- HTTP %s" % (len(eligible), r.status))
    except urllib.error.HTTPError as e:
        print("\nADD FAILED HTTP %s %s" % (e.code, e.read().decode()[:400]),
              file=sys.stderr)
        return 1

    time.sleep(3)
    after = list_members(key)
    missing = [em for em, _, _ in eligible if em not in after]
    print("verified: %d/%d now in the list" % (len(eligible) - len(missing), len(eligible)))
    if missing:
        print("NOT in list after add:", missing, file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
