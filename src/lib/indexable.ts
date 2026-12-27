/**
 * Whether a product page is worth a crawl.
 *
 * 213 of the 250 products are clinic sessions and 46 were from 2024 -- Uxbridge
 * MA, Chicago IL, dates two years gone. They still answer 200, so Google kept
 * crawling them, spreading crawl budget and authority across dead pages instead
 * of the 37 real products and 100 articles.
 *
 * Two signals, because neither alone is enough:
 *
 *  - Availability. A clinic that has happened has nothing left to sell. This
 *    catches most of them without reading a date.
 *  - A past year in the handle. Seventeen 2024 sessions never sold out, so they
 *    still read as "available" and availability alone left them in.
 *
 * Dates inside the titles are not used: many omit the year entirely, and the
 * handles are unreliable for identity -- the Boyds sessions carry Stevensville
 * handles -- but a four-digit year in a handle is unambiguous about *when*.
 *
 * Non-clinic products are never filtered. A plyo set that is temporarily out of
 * stock is still worth ranking, because it comes back.
 *
 * Lives here so the sitemap and the product page's robots tag read the same
 * rule. If they disagree, Google is told to index a page that is not listed, or
 * to crawl one that is.
 */
export function isIndexableProduct(
  product: { title: string; handle: string; variants: { availableForSale: boolean }[] },
  now: Date = new Date()
): boolean {
  if (!/\bHLT Clinic\b/i.test(product.title)) return true;

  const year = product.handle.match(/-(20\d{2})-/);
  if (year && Number(year[1]) < now.getFullYear()) return false;

  return product.variants.some((v) => v.availableForSale);
}
