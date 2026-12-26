import type { Metadata } from "next";
import JsonLd from "@/components/JsonLd";
import { ORGANIZATION, breadcrumbs } from "@/lib/schema";
import Script from "next/script";
import VelocityBadgeOptimizer from "@/components/VelocityBadgeOptimizer";
import LeaderboardRows from "@/components/LeaderboardRows";
import LeaderboardHandoff from "@/components/LeaderboardHandoff";
import { getLeaderboard, LEADERBOARD_LIMIT } from "@/lib/leaderboard";

export const metadata: Metadata = {
  // Kept under ~60 characters so the full title shows in results; the sport
  // keywords live in the h1 below, where length does not matter.
  title: "Throwing Velocity Leaderboard",
  description:
    "Verified softball velocity rankings and softball throwing results. Earn a " +
    "velocity badge and track softball development and arm strength by grad year.",
};

export default async function LeaderboardPage() {
  // Fetched here so rows are in the HTML. A null result just means the
  // widget renders it the old way -- slower, never broken.
  const seed = await getLeaderboard();

  return (
    <section>
      {/* The leaderboard is a published dataset of verified velocities, which
          is what it should be described as -- not a generic web page. */}
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Dataset",
          name: "High Level Throwing\u00ae Velocity Leaderboard",
          description:
            "Verified softball and baseball throwing velocity rankings by athlete, grad year and state.",
          url: "https://www.highlevelthrowing.com/leaderboard",
          creator: ORGANIZATION,
          isAccessibleForFree: true,
          keywords: [
            "softball throwing velocity",
            "baseball throwing velocity",
            "velocity leaderboard",
            "softball recruiting",
            "arm strength rankings",
          ],
        }}
      />
      <JsonLd data={breadcrumbs([{ name: "Velocity Leaderboard", path: "/leaderboard" }])} />
      <div className="section-head">
        <div className="section-tag">Velocity Leaderboard</div>
        <h1>Join the Softball &amp; Baseball Velocity Leaderboard</h1>
        <p>
          Join the HLT Leaderboard and compete against athletes around the world! Earn your VELOCITY BADGE and
          showcase them in your recruiting profiles! Do you have the strongest arm on the field?
        </p>
        <p style={{ fontSize: "0.85rem", marginTop: 18 }}>
          *To join the leaderboard you must attend a 2026 HLT Clinic, Receive a Video Assessment or be Accepted
          through one of our Partners.
        </p>
        <p style={{ fontSize: "0.85rem", marginTop: 8 }}>*All velocity numbers have been verified.</p>
      </div>
      {/* The widget mounts straight into this page.

          It used to sit in an iframe onto the Shopify theme, so reaching the
          table meant three sequential round trips: this page, then a 62KB
          themed document carrying 44 scripts and 5 stylesheets, and only then
          the widget that actually renders the rows. The theme contributed
          nothing — the embed markup contains no table at all. Loading the
          widget here removes two of those trips and the whole theme.

          The two assets are committed under public/vt as byte-for-byte copies
          of the upstream files, so they are plain static assets on this origin
          -- no second connection, and no upstream fetch on a cold cache, which
          measured 4.4s and blocked everything on this page. See public/vt for
          how to update them; the integrity hashes below must change with them.
          The API calls still cross to the widget host, so the preconnect for
          it lives in the root layout, ahead of everything that uses it. */}
      <link
        rel="stylesheet"
        href="/vt/velocity-widget.css"
        integrity="sha384-E5uKi6hho7tcuj7fBawCcHMnvmFGwTBdtUetQ33NwkaZ8QCQRGTxBKoZcMSHTOav"
        crossOrigin="anonymous"
      />
      <div style={{ maxWidth: 1180, margin: "0 auto" }}>
        {/* Two renders, swapped once. The server rows paint immediately; the
            widget's own container starts hidden because on init it blanks
            itself to "Loading..." until three API calls return, and a flash of
            vanishing rows is worse than a single wait. LeaderboardHandoff
            reveals the widget and removes these rows the moment it has painted
            real ones -- identical markup, so nothing shifts. */}
        {seed ? (
          <div id="vt-ssr-leaderboard">
            <div className="vtw-lb-wrap">
              <h2 className="vtw-lb-title">Leaderboard</h2>
              <LeaderboardRows athletes={seed.athletes} pillColors={seed.pillColors} />
            </div>
          </div>
        ) : null}
        <div
          id="vt-leaderboard-block"
          data-api-url="https://highlevelthrowingleaderboard.com"
          data-limit={LEADERBOARD_LIMIT}
          style={seed ? { display: "none" } : undefined}
        />
      </div>
      <Script
        src="/vt/velocity-widget.js"
        integrity="sha384-oP6d+drwlV/IoHse3ymhE7A7F1t6/Ko4sxEktqfjUiVYCUcgVIxW7EheWT955k/0"
        crossOrigin="anonymous"
        strategy="afterInteractive"
      />
      <VelocityBadgeOptimizer />
      {seed ? <LeaderboardHandoff /> : null}
    </section>
  );
}
