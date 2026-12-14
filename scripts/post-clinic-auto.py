#!/usr/bin/env python3
"""Add attendees of just-run clinics to TWnQLb, so flow VpfWrG mails them.

Unattended companion to clinic-attendee-batch.py. The difference is where the
roster comes from: that script needs every Shopify order fed in as JSON, which
means paginating months of orders through the Shopify MCP (50/page) every single
day. This one reads the roster out of Klaviyo instead -- the `Ordered Product`
metric (VVgdup) carries the full clinic product title in its `Name` property --
so the only Shopify input is the clinic product list, one MCP call.

ADDING TO TWnQLb SENDS EMAIL 1 IMMEDIATELY. Dry-run is the default; --commit
performs the add. A run is refused above --max profiles unless --force, so a
mistake in date resolution cannot turn into a mass send.

Pipeline:
  1. resolve each clinic product's date (clinic-attendee-batch's parser, plus
     LOCATION_DATE_OVERRIDES for clinics whose products are reused year to year)
  2. pick clinics that ran in [today - window, today)
  3. one Klaviyo segment, OR-ing `Ordered Product Name contains <location>` over
     those clinics, gives candidate profiles cheaply
  4. re-verify EVERY candidate against their own Ordered Product events, because
     a location substring can match a different year's clinic at the same venue
  5. drop: already in TWnQLb, UNSUBSCRIBED, suppressed, cancelled clinics, and
     anyone who already received any of the five post-clinic emails
  6. add the remainder

Usage:
  python3 scripts/post-clinic-auto.py --products clinic-products.json
  python3 scripts/post-clinic-auto.py --products clinic-products.json --commit

--products is {"products": [{"title": ..., "createdAt": ...}, ...]}, captured as:
  query { products(first: 250, query: "title:*HLT Clinic*",
                   sortKey: CREATED_AT, reverse: true) {
            pageInfo { hasNextPage endCursor } nodes { title createdAt } } }
"""

import argparse
import datetime as dt
import importlib.util
import json
import os
import pathlib
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

LIST_ID = "TWnQLb"              # Clinic Attendees -> triggers flow VpfWrG
ORDERED_PRODUCT = "VVgdup"
RECEIVED_EMAIL = "YcBZzJ"
POST_CLINIC_MESSAGES = {        # the five emails of VpfWrG
    "WyEMjy": "E1", "X74zAM": "E2", "U4AAR4": "E3",
    "UAYp8h": "E4", "Rywqny": "E5",
}
REVISION = "2026-07-15"
KLAVIYO = "https://a.klaviyo.com"

# Clinics whose Shopify products are REUSED across years, so the title's weekday
# + month + day resolves against a createdAt from a previous cycle and lands far
# in the past. Keyed on clinic_location(); value is the LAST session date.
# Verified 2026-11-24: Tracy's products were created 2024-10-29 reading
# "December 5th" (infers 2024) but the live page is .../tracy-ca-december-2026;
# Poland's say "2027" in the title but were created 2024-12-10 (infers 2025).
LOCATION_DATE_OVERRIDES = {
    "hlt clinic - tracy, ca": "2026-12-06",
    "hlt clinic - poland, oh 2027": "2027-02-06",
}

_HERE = pathlib.Path(__file__).resolve().parent


def _load_batch_module():
    """Reuse the tested date parser from clinic-attendee-batch.py."""
    path = _HERE / "clinic-attendee-batch.py"
    spec = importlib.util.spec_from_file_location("clinic_attendee_batch", path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


BATCH = _load_batch_module()
resolve_date = BATCH.resolve_date
clinic_location = BATCH.clinic_location
is_cancelled = BATCH.is_cancelled


def _headers(key, write=False):
    h = {
        "Authorization": "Klaviyo-API-Key " + key,
        "revision": REVISION,
        "accept": "application/vnd.api+json",
    }
    if write:
        h["content-type"] = "application/vnd.api+json"
    return h


def kl(method, path, key, body=None, tries=5):
    url = path if path.startswith("http") else KLAVIYO + path
    for attempt in range(tries):
        req = urllib.request.Request(
            url,
            data=json.dumps(body).encode() if body is not None else None,
            headers=_headers(key, write=body is not None),
            method=method,
        )
        try:
            resp = urllib.request.urlopen(req)
            raw = resp.read()
            return resp.status, (json.loads(raw) if raw else None)
        except urllib.error.HTTPError as e:
            if e.code == 429:
                time.sleep(9)
                continue
            return e.code, e.read().decode()[:400]
        except Exception:                       # DNS blips, resets
            time.sleep(4)
    return 0, "exhausted retries"


def clinic_dates(products):
    """{product title -> date}, Coach Access inheriting its location's latest."""
    by_title, by_loc = {}, {}
    for p in products:
        d = resolve_date(p["title"], p["createdAt"])
        by_title[p["title"]] = d
        if d:
            loc = clinic_location(p["title"])
            by_loc[loc] = max(d, by_loc.get(loc, d))
    for title, d in list(by_title.items()):
        if d is None:
            by_title[title] = by_loc.get(clinic_location(title))
    # Overrides win over anything inferred, for every product at that location.
    for title in by_title:
        ov = LOCATION_DATE_OVERRIDES.get(clinic_location(title))
        if ov:
            by_title[title] = dt.date.fromisoformat(ov)
    return by_title


def location_label(title):
    """Human/segment-friendly location prefix, original casing preserved."""
    loc = clinic_location(title)                # lowercased
    return title[:len(loc)] if title.lower().startswith(loc) else loc


def eligible_clinics(by_title, today, window_days):
    """Clinics that ran inside the window, grouped by location label."""
    cutoff = today - dt.timedelta(days=window_days)
    groups = {}
    for title, d in by_title.items():
        if d is None or is_cancelled(title):
            continue
        if cutoff <= d < today:
            label = location_label(title)
            g = groups.setdefault(label, {"label": label, "titles": [], "date": d})
            g["titles"].append(title)
            g["date"] = max(g["date"], d)
    return groups


def list_members(key):
    members, url = set(), f"/api/lists/{LIST_ID}/profiles?page[size]=100"
    while url:
        status, body = kl("GET", url, key)
        if status != 200 or isinstance(body, str):
            raise SystemExit(f"could not read list {LIST_ID}: {status} {body}")
        for p in body["data"]:
            members.add((p["attributes"].get("email") or "").lower())
        url = (body.get("links") or {}).get("next")
        time.sleep(0.4)
    return members


def candidates_via_segment(labels, key, settle):
    """One throwaway segment OR-ing `Ordered Product Name contains <label>`."""
    conditions = [{
        "type": "profile-metric",
        "metric_id": ORDERED_PRODUCT,
        "measurement": "count",
        "measurement_filter": {"type": "numeric", "operator": "greater-than", "value": 0},
        "timeframe_filter": {"type": "date", "operator": "after", "date": "2025-01-01"},
        "metric_filters": [{"property": "Name",
                            "filter": {"type": "string", "operator": "contains",
                                       "value": label}}],
    } for label in labels]
    name = "TMP post-clinic-auto %s" % dt.datetime.now(dt.timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    status, body = kl("POST", "/api/segments", key, {
        "data": {"type": "segment", "attributes": {
            "name": name, "definition": {"condition_groups": [{"conditions": conditions}]}}}})
    if status != 201 or isinstance(body, str):
        raise SystemExit(f"segment create failed: {status} {body}")
    sid = body["data"]["id"]
    try:
        time.sleep(settle)                      # segments need ~75-95s to build
        rows, url = [], f"/api/segments/{sid}/profiles?page[size]=100"
        while url:
            status, body = kl("GET", url, key)
            if status != 200 or isinstance(body, str):
                raise SystemExit(f"segment read failed: {status} {body}")
            rows += [{"id": p["id"],
                      "email": (p["attributes"].get("email") or "").lower()}
                     for p in body["data"]]
            url = (body.get("links") or {}).get("next")
            time.sleep(0.4)
        return rows
    finally:
        kl("DELETE", f"/api/segments/{sid}", key)


def profile_events(pid, metric, key):
    f = urllib.parse.quote(f'equals(profile_id,"{pid}"),equals(metric_id,"{metric}")', safe="")
    status, body = kl("GET", f"/api/events?filter={f}&page[size]=100&sort=-datetime", key)
    if status != 200 or isinstance(body, str):
        return None
    return body["data"]


def _event_date(ev):
    """The event's own timestamp, i.e. when the registrant actually bought."""
    raw = (ev["attributes"].get("datetime")
           or (ev["attributes"].get("event_properties") or {}).get("$event_time"))
    if not raw:
        return None
    try:
        return dt.datetime.fromisoformat(str(raw).replace("Z", "+00:00")).date()
    except ValueError:
        return None


# A clinic is bought before it runs, and venues repeat at most annually, so a
# registration this far ahead of the resolved clinic date belongs to a previous
# cycle at the same venue rather than to this one.
MAX_LEAD_DAYS = 300


def clinic_dates_by_location(by_title):
    """{location -> clinic date} for every location the catalogue still knows."""
    out = {}
    for title, d in by_title.items():
        if d is None or is_cancelled(title):
            continue
        loc = clinic_location(title)
        out[loc] = max(d, out.get(loc, d))
    return out


def verify(rows, by_title, groups, key, today, window_days):
    """Confirm each candidate really registered for a clinic in the window."""
    cutoff = today - dt.timedelta(days=window_days)
    eligible_titles = {t for g in groups.values() for t in g["titles"]}
    # Locations of the clinics that ran in the window. Titles get renamed when a
    # clinic is rescheduled -- and renamed products orphan the Ordered Product
    # events that still carry the OLD title -- but the location never changes,
    # so it is the only stable key between an event and the live catalogue.
    eligible_locs = {clinic_location(t): by_title.get(t)
                     for g in groups.values() for t in g["titles"]}
    by_loc = clinic_dates_by_location(by_title)
    keep, rejected = [], []
    for r in rows:
        evs = profile_events(r["id"], ORDERED_PRODUCT, key)
        time.sleep(0.35)
        if evs is None:
            rejected.append((r, "events unreadable"))
            continue
        clinic_evs = [e for e in evs
                      if "hlt clinic" in (((e["attributes"].get("event_properties") or {})
                                           .get("Name") or "").lower())]
        names = {(e["attributes"].get("event_properties") or {}).get("Name") or ""
                 for e in clinic_evs}
        if any(is_cancelled(n) for n in names):
            rejected.append((r, "cancelled clinic"))
            continue
        matched = sorted(n for n in names if n in eligible_titles)
        if not matched:
            # Title not in the live catalogue (renamed or deleted), or a
            # different year at the same venue. Fall back to the event's own
            # location + timestamp: the clinic DATE comes from the live
            # catalogue entry for that location, and the registration must sit
            # within MAX_LEAD_DAYS before it to belong to this cycle.
            in_window, stale = [], False
            for e in clinic_evs:
                name = (e["attributes"].get("event_properties") or {}).get("Name") or ""
                d = by_title.get(name)
                if d is None:
                    d = eligible_locs.get(clinic_location(name)) \
                        or by_loc.get(clinic_location(name))
                if d is None or not (cutoff <= d < today):
                    continue
                bought = _event_date(e)
                if bought is not None and not (
                        d - dt.timedelta(days=MAX_LEAD_DAYS) <= bought <= d):
                    stale = True
                    continue
                in_window.append(name)
            if not in_window:
                rejected.append((r, "earlier cycle at same venue" if stale
                                 else "no clinic in window"))
                continue
            matched = sorted(set(in_window))
        sent = set()
        rec = profile_events(r["id"], RECEIVED_EMAIL, key)
        time.sleep(0.35)
        if rec:
            sent = {POST_CLINIC_MESSAGES[m]
                    for m in {(e["attributes"].get("event_properties") or {}).get("$message")
                              for e in rec}
                    if m in POST_CLINIC_MESSAGES}
        if sent:
            rejected.append((r, "already had " + ",".join(sorted(sent))))
            continue
        keep.append({**r, "clinics": matched})
    return keep, rejected


def consent_ok(emails, key):
    """UNSUBSCRIBED and suppressed are excluded; NEVER_SUBSCRIBED is allowed.

    Austin's standing decision (2026-10-16): buying a clinic session IS the
    opt-in. The flow sends regardless of consent once a profile is on the list,
    so filtering NEVER_SUBSCRIBED here only ever produced silent gaps.
    """
    out = {}
    emails = list(emails)
    for i in range(0, len(emails), 20):
        chunk = emails[i:i + 20]
        f = "any(email," + json.dumps(chunk, separators=(",", ":")) + ")"
        status, body = kl(
            "GET",
            "/api/profiles?filter=%s&additional-fields[profile]=subscriptions&page[size]=100"
            % urllib.parse.quote(f, safe=""),
            key)
        if status != 200 or isinstance(body, str):
            raise SystemExit(f"consent read failed: {status} {body}")
        if len(body["data"]) != len(chunk):
            raise SystemExit(
                "consent read returned %d of %d profiles -- refusing to guess; "
                "fix the query before sending" % (len(body["data"]), len(chunk)))
        for p in body["data"]:
            a = p["attributes"]
            mk = (((a.get("subscriptions") or {}).get("email") or {}).get("marketing") or {})
            out[(a.get("email") or "").lower()] = {
                "consent": mk.get("consent"),
                "suppression": mk.get("suppression") or [],
            }
        time.sleep(2)
    return out


def main():
    ap = argparse.ArgumentParser(
        description="Automatically mail attendees of clinics that have just run.")
    ap.add_argument("--products", required=True,
                    help='JSON: {"products":[{"title","createdAt"},...]}')
    ap.add_argument("--commit", action="store_true",
                    help="actually add to TWnQLb (this SENDS email 1 immediately)")
    ap.add_argument("--window-days", type=int, default=21)
    ap.add_argument("--max", type=int, default=200,
                    help="refuse to send to more than this many (default 200)")
    ap.add_argument("--force", action="store_true", help="override --max")
    ap.add_argument("--today", help="override today (YYYY-MM-DD), for testing")
    ap.add_argument("--settle", type=int, default=100,
                    help="seconds to wait for the segment to build (default 100)")
    args = ap.parse_args()

    key = os.environ.get("KLAVIYO_PRIVATE_KEY")
    if not key:
        print("KLAVIYO_PRIVATE_KEY not set -- source storefront/.env.local first",
              file=sys.stderr)
        return 2

    today = (dt.date.fromisoformat(args.today) if args.today
             else dt.datetime.now(dt.timezone.utc).date())
    doc = json.load(open(args.products))
    products = doc["products"] if isinstance(doc, dict) else doc

    by_title = clinic_dates(products)
    groups = eligible_clinics(by_title, today, args.window_days)
    print("today %s | clinic products %d | window %dd"
          % (today, len(products), args.window_days))

    if not groups:
        print("no clinic ran in the window -- nothing to do")
        return 0
    print("\nclinics that ran in the window:")
    for g in sorted(groups.values(), key=lambda g: g["date"]):
        print("   %s  %s  (%d products)" % (g["date"], g["label"], len(g["titles"])))

    rows = candidates_via_segment(sorted(groups), key, args.settle)
    print("\ncandidate registrants from Klaviyo: %d" % len(rows))

    members = list_members(key)
    rows = [r for r in rows if r["email"] and r["email"] not in members]
    print("not already in %s: %d" % (LIST_ID, len(rows)))
    if not rows:
        print("nothing to add")
        return 0

    keep, rejected = verify(rows, by_title, groups, key, today, args.window_days)
    print("verified as attended-and-never-mailed: %d" % len(keep))
    if rejected:
        print("excluded %d:" % len(rejected))
        for r, why in rejected[:20]:
            print("   %-38s %s" % (r["email"][:38], why))

    if not keep:
        print("nothing to add")
        return 0

    consent = consent_ok([r["email"] for r in keep], key)
    final, blocked = [], []
    for r in keep:
        c = consent.get(r["email"], {})
        if c.get("consent") == "UNSUBSCRIBED":
            blocked.append((r["email"], "UNSUBSCRIBED"))
        elif c.get("suppression"):
            blocked.append((r["email"], "suppressed"))
        else:
            final.append(r)
    if blocked:
        print("\nheld back for consent/suppression: %d" % len(blocked))
        for em, why in blocked[:20]:
            print("   %-38s %s" % (em[:38], why))

    print("\nTO ADD: %d" % len(final))
    for r in sorted(final, key=lambda r: r["email"])[:40]:
        print("   %-38s %s" % (r["email"][:38], r["clinics"][0][:58]))
    if len(final) > 40:
        print("   ... and %d more" % (len(final) - 40))

    if len(final) > args.max and not args.force:
        print("\nREFUSED: %d exceeds --max %d. A jump this size usually means a "
              "date resolved wrong. Re-run with --force only after checking the "
              "clinic list above." % (len(final), args.max), file=sys.stderr)
        return 3

    if not args.commit:
        print("\nDRY RUN -- nothing sent. Re-run with --commit to add and mail.")
        return 0

    ids = [r["id"] for r in final]
    for i in range(0, len(ids), 100):
        chunk = ids[i:i + 100]
        status, body = kl("POST", f"/api/lists/{LIST_ID}/relationships/profiles", key,
                          {"data": [{"type": "profile", "id": p} for p in chunk]})
        print("added chunk %d (%d) -> %s %s"
              % (i // 100 + 1, len(chunk), status,
                 "" if status == 204 else (body or "")))
        if status != 204:
            print("ABORTING: add failed", file=sys.stderr)
            return 4
        time.sleep(2)
    print("\nadded %d profiles to %s -- flow VpfWrG email 1 is now sending"
          % (len(ids), LIST_ID))
    return 0


if __name__ == "__main__":
    sys.exit(main())
