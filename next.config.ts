import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "cdn.shopify.com",
      },
      {
        protocol: "https",
        hostname: "highlevelthrowing.com",
        pathname: "/cdn/shop/**",
      },
      {
        protocol: "https",
        hostname: "*.myshopify.com",
      },
      {
        // Clinic artwork from the Tockify calendar feed.
        protocol: "https",
        hostname: "d3flpus5evl89n.cloudfront.net",
      },
      {
        // Velocity-leaderboard rank badges. Only the badge folder: this is here
        // so VelocityBadgeOptimizer can route them through the image optimizer,
        // not to make the whole leaderboard host an image source.
        protocol: "https",
        hostname: "highlevelthrowingleaderboard.com",
        pathname: "/public/badges/**",
      },
    ],
  },
  // This domain used to serve the Shopify storefront, so links out in the wild
  // (the Tockify clinic calendar, emails, social posts, search results) still
  // point at /pages/... and /blogs/... . Those live on the Shopify store, which
  // now answers on its myshopify domain, so forward them there instead of 404ing.
  async redirects() {
    const SHOPIFY_STORE = "https://high-level-throwing.myshopify.com";

    /**
     * The ® came out of these product handles so the URLs stop needing
     * percent-encoding. An encoded ® arrives as %C2%AE when it survives the
     * trip and as a malformed %AE when something mangles it, and the second
     * form cannot be decoded at all — production threw `failed to decode
     * param` on exactly that.
     *
     * Shopify's own URL redirects only answer on the myshopify domain, so they
     * do nothing for this app. Without these the old addresses returned a soft
     * 404: HTTP 200 carrying not-found content under a self-referencing
     * canonical, which Google reads as a thin duplicate rather than a move.
     *
     * Permanent, so the ranking the old address earned follows it across.
     */
    const RENAMED: [string, string][] = [
      ["high-level-pitching®-youth", "high-level-pitching-youth"],
      ["high-level-pitching®-bundle", "high-level-pitching-bundle-player-coach"],
      ["high-level-pitching®-softball", "high-level-pitching-softball"],
      ["high-level-pitching®-advanced", "high-level-pitching-advanced"],
      [
        "high-level-throwing®-video-assessment-throwing-program",
        "high-level-throwing-video-assessment-throwing-program",
      ],
      [
        "high-level-throwing®-x-pocket-radars-14-day-throwing-program",
        "high-level-throwing-x-pocket-radars-14-day-throwing-program",
      ],
    ];
    const renamedProducts = RENAMED.flatMap(([from, to]) =>
      // Both spellings: the bare character, and the encoding a browser sends.
      [...new Set([`/products/${from}`, `/products/${encodeURIComponent(from)}`])].map(
        (source) => ({ source, destination: `/products/${to}`, permanent: true })
      )
    );

    /**
     * Clinic pages whose Shopify handle was corrected after the page had gone
     * out. Shopify's own redirect answers only on the myshopify domain, so
     * without this the old address returns 200 here under a canonical pointing
     * at itself — a duplicate of the live page, and it renders the embedded
     * version rather than the matched one, so anyone holding the old link gets
     * the wrong layout.
     *
     * Permanent: the handle is not coming back.
     */
    const RENAMED_PAGES: [string, string][] = [
      [
        "high-level-throwing-clinic-new-albany-in-feburary-2027",
        "high-level-throwing-clinic-new-albany-in-february-2027",
      ],
      // The ® came out of these page handles for the same reason it came out
      // of the product handles above: the encoded form is %C2%AE at best and a
      // malformed %AE at worst, which cannot be decoded at all. Shopify's own
      // redirect (redirectNewHandle) answers only on the myshopify domain, so
      // these are what keep the old addresses alive here.
      ["high-level-throwing®-clinic-franklin-ky", "high-level-throwing-clinic-franklin-ky"],
      ["high-level-throwing®-clinic-new-orleans-la", "high-level-throwing-clinic-new-orleans-la"],
      ["high-level-throwing®-clinic-oakland-ca-2023", "high-level-throwing-clinic-oakland-ca-2023"],
      ["high-level-throwing®-clinic-philadelphia-pa", "high-level-throwing-clinic-philadelphia-pa"],
      ["high-level-throwing®-clinic-indianapolis-in", "high-level-throwing-clinic-indianapolis-in"],
      ["high-level-throwing®-clinic-cypress-tx-2023", "high-level-throwing-clinic-cypress-tx-2023"],
      ["high-level-throwing®-clinic-gallatin-tn", "high-level-throwing-clinic-gallatin-tn"],
      ["high-level-throwing®-clinic-clarksville-tn", "high-level-throwing-clinic-clarksville-tn"],
      ["high-level-throwing®-clinic-san-diego-ca", "high-level-throwing-clinic-san-diego-ca"],
      ["high-level-throwing®-webinar", "high-level-throwing-webinar"],
      ["high-level-throwing®-clinic-encino-ca", "high-level-throwing-clinic-encino-ca"],
      ["high-level-throwing®-clinic-louisville-ky", "high-level-throwing-clinic-louisville-ky"],
      ["high-level-throwing®-clinic-denver-co", "high-level-throwing-clinic-denver-co"],
      ["high-level-throwing®-clinic-felton-de", "high-level-throwing-clinic-felton-de"],
      ["high-level-throwing®-clinic-saratoga-ca", "high-level-throwing-clinic-saratoga-ca"],
      ["high-level-pitching®-webinar", "high-level-pitching-webinar"],
      ["high-level-throwing®-clinic-cypress-tx-2024", "high-level-throwing-clinic-cypress-tx-2024"],
      ["high-level-pitching®-video-assessment", "high-level-pitching-video-assessment"],
    ];
    const renamedPages = RENAMED_PAGES.flatMap(([from, to]) =>
      // Both spellings, as with the products: the bare character and the
      // percent-encoding a browser actually sends.
      [...new Set([`/pages/${from}`, `/pages/${encodeURIComponent(from)}`])].map(
        (source) => ({ source, destination: `/pages/${to}`, permanent: true })
      )
    );

    /** Articles whose handle lost its ®, same reasoning as the pages above. */
    const RENAMED_ARTICLES: [string, string][] = [
      ["high-level-throwing®-x-supercollider-how-data-ai-are-shaping-sport", "high-level-throwing-x-supercollider-how-data-ai-are-shaping-sport"],
      ["taylor-pleasants-x-high-level-throwing®-florida-vibe-pro-softball", "taylor-pleasants-x-high-level-throwing-florida-vibe-pro-softball"],
      ["softball-throwing-mechanics-changing-arm-patterns-high-level-throwing®", "softball-throwing-mechanics-changing-arm-patterns-high-level-throwing"],
      ["high-level-throwing®-clinics-schedule-today", "high-level-throwing-clinics-schedule-today"],
      ["you-are-here-home-high-level-throwing-baseball-softball-building-a-remote-training-platform-for-a-sustainable-future-high-level-throwing®-baseball-softball-building-a-remote-training-platform-for-a-sustainable-future-high-level-throwing®", "you-are-here-home-high-level-throwing-baseball-softball-building-a-remote-training-platform-for-a-sustainable-future-high-level-throwing-baseball-softball-building-a-remote-training-platform-for-a-sustainable-future-high-level-throwing"],
    ];
    const renamedArticles = RENAMED_ARTICLES.flatMap(([from, to]) =>
      [...new Set([`/blogs/news/${from}`, `/blogs/news/${encodeURIComponent(from)}`])].map(
        (source) => ({ source, destination: `/blogs/news/${to}`, permanent: true })
      )
    );

    return [
      ...renamedProducts,
      ...renamedPages,
      ...renamedArticles,
      // /pages/:handle is handled in-app by app/pages/[handle] so Shopify-authored
      // pages (clinics especially) render inside this site rather than sending
      // visitors off to the Shopify store.
      // The video assessment page is now rendered natively, so the old
      // Shopify page handle points at it instead of embedding the store.
      {
        source: "/pages/high-level-throwing-video-breakdown-12-week-throwing-program",
        destination: "/video-assessment",
        permanent: false,
      },
      // The clinic schedule is served natively at /clinics (see
      // app/pages/[handle]'s isClinicRegistrationPage comment). /pages/clinics
      // and /pages/sample-clinics fall through to the Shopify SimpleEmbed
      // iframe instead of that, which is the old site — including in Google's
      // indexed result — so send both straight to the new page.
      // The Beaufort, SC clinic was cancelled on 2026-11-16 and its Shopify page
      // unpublished. Without this the URL still answered 200 with a ghost of the
      // page -- the clinic's title, an empty embed and a waitlist form. Anyone
      // holding a registration link lands on the schedule instead. Temporary,
      // not permanent: the handle may be reused if the clinic is rebooked.
      {
        source: "/pages/high-level-throwing-clinic-beaufort-sc-december-2026",
        destination: "/clinics",
        permanent: false,
      },
      { source: "/pages/clinics", destination: "/clinics", permanent: true },
      { source: "/pages/sample-clinics", destination: "/clinics", permanent: true },
      /**
       * Shopify pages whose handle this site now answers natively.
       *
       * Both URLs were live and both returned 200, so each of these was a
       * duplicate of its own page -- and the /pages/ copy was the bad one. It
       * has no <h1>, it self-canonicalises instead of pointing at the native
       * page, so the two competed with each other in search, and it renders
       * the real content inside a fixed-height iframe onto /api/embed/*, which
       * is 64KB of Shopify theme and 45 scripts before anything the visitor
       * came for. Google Ads data shows real visitors landing on
       * /pages/leaderboard on phones, where that iframe also skips the badge
       * optimisation that only runs on the native page.
       *
       * Permanent, because the native page is the one that should rank: these
       * handles are not coming back.
       */
      ...["leaderboard", "velocity-tracker", "contact", "shipping", "refund-policy", "privacy-policy", "terms-of-service"].map(
        (h) => ({ source: `/pages/${h}`, destination: `/${h}`, permanent: true }),
      ),
      /**
       * /pages/about-us was splitting the About page's search visibility with
       * /about: Google showed the two 2,834 and 3,182 times last quarter, and
       * the one taking nearly half the impressions is a frame onto the old
       * Shopify theme with 411 words, no <h1> and no structured data, against
       * /about's 1,021 words. It also self-canonicalised, so it was asking to
       * be indexed in its own right rather than pointing at the real page.
       *
       * Kept separate from the list above only because it is the one handle
       * whose Shopify name does not match the native route.
       */
      { source: "/pages/about-us", destination: "/about", permanent: true },
      /**
       * /pages/training is the old home of the remote training programs, which
       * are the video assessments -- Austin confirmed the mapping. Google showed
       * it 2,298 times last quarter against a frame onto the old theme with no
       * <h1>, so that visibility was landing on a page that could not describe
       * itself. /video-assessment is the page that sells the same thing.
       */
      { source: "/pages/training", destination: "/video-assessment", permanent: true },
      // Everything else Shopify owns that this domain used to answer for, and
      // that customer emails, marketing links and ads still point at:
      //   /orders/<token>   order status page in every confirmation email
      //   /account*         customer login and order history
      //   /checkouts/*      abandoned-checkout recovery links
      //   /cart/<id>:<qty>  add-to-cart permalinks used in campaigns
      //   /policies/*       the canonical policy pages Shopify links to
      // :path+ on /cart matches only sub-paths, so this site's own cart page
      // is untouched.
      { source: "/orders/:path*", destination: `${SHOPIFY_STORE}/orders/:path*`, permanent: false },
      { source: "/account", destination: `${SHOPIFY_STORE}/account`, permanent: false },
      { source: "/account/:path*", destination: `${SHOPIFY_STORE}/account/:path*`, permanent: false },
      { source: "/checkouts/:path*", destination: `${SHOPIFY_STORE}/checkouts/:path*`, permanent: false },
      { source: "/cart/:path+", destination: `${SHOPIFY_STORE}/cart/:path+`, permanent: false },
      { source: "/policies/:path*", destination: `${SHOPIFY_STORE}/policies/:path*`, permanent: false },
      { source: "/apps/:path*", destination: `${SHOPIFY_STORE}/apps/:path*`, permanent: false },
      { source: "/tools/:path*", destination: `${SHOPIFY_STORE}/tools/:path*`, permanent: false },
      // Collections used to render on the Shopify theme. Sending people there
      // now drops them onto the old storefront, so keep them in the shop here.
      { source: "/collections/:path*", destination: "/shop", permanent: false },
    ];
  },
  // Shopify app-proxy paths. Digital download links are issued under
  // /a/downloads/... on the shop's own domain — every link already emailed to a
  // customer points here, and this domain now answers from Vercel, so without
  // this they 404. The token in the path is what authorises the download.
  //
  // A rewrite rather than a redirect: a redirect moved the customer to
  // high-level-throwing.myshopify.com, so a link that said highlevelthrowing.com
  // in their inbox opened on a domain they did not recognise — which reads as
  // phishing and gets rewritten or flagged by some mail filters. Proxying keeps
  // them on the domain the email promised, and the "Download Now" button on that
  // page is a relative /a/... link, so it comes back through here too.
  // This path used to answer with a redirect, and a browser that cached it kept
  // sending customers to the old destination after the fix went out — the first
  // person to retry saw nothing until they opened a different browser. Telling
  // the browser never to store a response here means the next change to how
  // downloads are served reaches everyone immediately.
  async headers() {
    /**
     * Content-Security-Policy, REPORT-ONLY.
     *
     * Report-only means the browser blocks nothing: it evaluates the policy and
     * POSTs a report to /api/csp-report describing what it *would* have blocked.
     * That is deliberate. Several of the third parties here inject further hosts
     * at runtime that never appear in the served HTML -- Google Tag Manager
     * pulls analytics and doubleclick, Klaviyo pulls a second tracking domain --
     * so a policy written from the HTML alone would be wrong in ways that only
     * show up as a broken checkout or silent analytics.
     *
     * The list below is the audited starting point. Watch the reports in the
     * Vercel runtime logs, fold in anything legitimate, and only then rename the
     * header to Content-Security-Policy to start enforcing.
     *
     * 2026-12-14 audit of a 6-hour window: 100 violations, every one legitimate.
     * 91 were Google Ads conversion tracking (www.google.com, ad.doubleclick.net,
     * googleads.g.doubleclick.net, www.googleadservices.com), the rest Meta's
     * pixel, Adobe Typekit, and Shopify scripts from high-level-throwing.myshopify.com
     * -- which *.shopify.com does not match. All are folded in above. Enforcing
     * before this audit would have silently killed conversion tracking.
     *
     * STILL OUTSTANDING, and the one thing that blocks enforcement: the single
     * base-uri report is OUR OWN <base href> -- the embed proxy injects it so the
     * Shopify theme's relative asset URLs resolve back to the store, so it cannot
     * just be stripped. base-uri is deliberately NOT widened here, because a
     * foreign base href is exactly the injection this directive exists to stop
     * and widening it globally would weaken every other page. Enforcing therefore
     * needs the embed route carved out first (its own CSP, or no CSP) -- do that
     * before renaming the header below.
     *
     * 'unsafe-inline'/'unsafe-eval' are present because Next's hydration and
     * the tag managers require them; tightening that needs nonces and is a
     * separate piece of work.
     */
    const csp = [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://*.shopify.com https://*.myshopify.com " +
        "https://*.klaviyo.com https://www.googletagmanager.com https://www.google-analytics.com " +
        "https://connect.facebook.net https://googleads.g.doubleclick.net " +
        "https://player.vimeo.com https://highlevelthrowingleaderboard.com https://*.vercel-insights.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://*.klaviyo.com https://use.typekit.net",
      "img-src 'self' data: blob: https:",
      "font-src 'self' data: https://fonts.gstatic.com https://*.klaviyo.com",
      "frame-src 'self' https://player.vimeo.com https://www.youtube.com https://www.youtube-nocookie.com " +
        "https://*.klaviyo.com https://*.shopify.com https://tockify.com https://www.facebook.com " +
        "https://ad.doubleclick.net",
      "connect-src 'self' https://*.shopify.com https://*.myshopify.com https://*.klaviyo.com " +
        "https://www.google-analytics.com https://analytics.google.com https://stats.g.doubleclick.net " +
        "https://www.google.com https://www.googleadservices.com https://ad.doubleclick.net " +
        "https://googleads.g.doubleclick.net " +
        "https://*.facebook.com https://highlevelthrowingleaderboard.com https://tockify.com " +
        // The contact form posts the enquiry email from the browser. form-action
        // already allowed formsubmit.co, but that directive governs <form action>,
        // not fetch() -- connect-src is what a fetch is checked against, and its
        // absence here was being reported on every single enquiry. Report-only
        // meant it still went through; enforcing without this would have taken
        // the contact form down silently.
        "https://formsubmit.co " +
        "https://*.vercel-insights.com https://vitals.vercel-insights.com",
      "media-src 'self' https:",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self' https://*.myshopify.com https://*.shopify.com https://formsubmit.co " +
        "https://www.facebook.com",
      "frame-ancestors 'self'",
      "report-uri /api/csp-report",
    ].join("; ");

    // Baseline hardening on every response.
    const security = [
      { key: "Content-Security-Policy-Report-Only", value: csp },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      // SAMEORIGIN rather than DENY: the clinic registration pages render the
      // proxied Shopify page in an iframe on this same origin.
      { key: "X-Frame-Options", value: "SAMEORIGIN" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
    ];
    return [
      { source: "/:path*", headers: security },
      { source: "/a/:path*", headers: [{ key: "Cache-Control", value: "no-store, must-revalidate" }] },
    ];
  },
};

export default nextConfig;
