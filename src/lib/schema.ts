import { SITE_URL, SITE_NAME } from "./site";

/**
 * Shared JSON-LD builders.
 *
 * The clinic, product and article pages already emit rich schema and are not
 * touched here. This fills the gap on the pages that had none -- the service
 * pages, /about, /articles and /contact -- so every page tells search engines
 * what it is rather than leaving them to guess from the copy.
 *
 * Everything here is a plain object handed to <JsonLd>, which does the
 * escaping. No values are interpolated into markup directly.
 */

/** Used as `publisher`/`provider` so every page points at the same entity. */
export const ORGANIZATION = {
  "@type": "Organization",
  "@id": `${SITE_URL}/#organization`,
  name: SITE_NAME,
  url: SITE_URL,
  logo: `${SITE_URL}/icon.png`,
};

/**
 * Austin as a named expert. Search engines weigh author identity for
 * coaching and health-adjacent advice, and the articles already reference a
 * Person -- this gives that reference a page of its own to resolve to.
 */
export const AUSTIN = {
  "@type": "Person",
  "@id": `${SITE_URL}/about#austin`,
  name: "Austin Wasserman",
  jobTitle: "Founder & Throwing Coach",
  worksFor: { "@id": `${SITE_URL}/#organization` },
  url: `${SITE_URL}/about`,
  knowsAbout: [
    "softball throwing mechanics",
    "baseball throwing mechanics",
    "arm care",
    "throwing velocity development",
    "overhand throwing",
    "arm path",
    "youth softball development",
  ],
};

/**
 * Breadcrumbs. Google renders these in place of the raw URL in a result, so a
 * clinic page reads "High Level Throwing > Clinics" rather than a path.
 */
export function breadcrumbs(trail: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [{ name: "Home", path: "/" }, ...trail].map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.name,
      item: `${SITE_URL}${c.path === "/" ? "" : c.path}`,
    })),
  };
}

/**
 * A thing the business sells that is not a shippable product -- assessments,
 * consulting, on-site team sessions. `Service` is the type Google expects for
 * these; `Product` on a non-product page is a mismatch it can penalise.
 */
export function service(opts: {
  name: string;
  description: string;
  path: string;
  serviceType: string;
  /** Omit where pricing genuinely varies; a wrong price is worse than none. */
  price?: string;
  areaServed?: string;
}) {
  const node: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Service",
    name: opts.name,
    description: opts.description,
    serviceType: opts.serviceType,
    url: `${SITE_URL}${opts.path}`,
    provider: ORGANIZATION,
    areaServed: opts.areaServed ?? "United States",
    audience: {
      "@type": "Audience",
      audienceType: "Softball and baseball athletes, coaches and travel organizations",
    },
  };
  if (opts.price) {
    node.offers = {
      "@type": "Offer",
      price: opts.price,
      priceCurrency: "USD",
      availability: "https://schema.org/InStock",
      url: `${SITE_URL}${opts.path}`,
    };
  }
  return node;
}
