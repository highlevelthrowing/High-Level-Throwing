import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";
import { isShopifyConfigured } from "@/lib/shopify/client";
import { getProducts } from "@/lib/shopify/products";
import { getClinics } from "@/lib/clinics";
import { getArticles } from "@/lib/shopify/articles";
import { ARTICLE_PATHS } from "@/lib/articles";
import { isIndexableProduct } from "@/lib/indexable";

// Rebuilt daily — the clinic schedule and catalogue move often enough that a
// build-time snapshot would go stale between deploys.
export const revalidate = 86400;

const STATIC_PATHS: { path: string; priority: number; changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"] }[] = [
  { path: "/", priority: 1.0, changeFrequency: "weekly" },
  { path: "/clinics", priority: 0.9, changeFrequency: "daily" },
  { path: "/video-assessment", priority: 0.9, changeFrequency: "weekly" },
  { path: "/shop", priority: 0.9, changeFrequency: "weekly" },
  { path: "/books", priority: 0.8, changeFrequency: "weekly" },
  { path: "/leaderboard", priority: 0.8, changeFrequency: "daily" },
  { path: "/articles", priority: 0.7, changeFrequency: "weekly" },
  { path: "/about", priority: 0.6, changeFrequency: "monthly" },
  { path: "/college-consulting", priority: 0.6, changeFrequency: "monthly" },
  { path: "/contact", priority: 0.6, changeFrequency: "monthly" },
  { path: "/velocity-tracker", priority: 0.5, changeFrequency: "monthly" },
  { path: "/showcase", priority: 0.4, changeFrequency: "monthly" },
  { path: "/terms-of-service", priority: 0.2, changeFrequency: "yearly" },
  { path: "/privacy-policy", priority: 0.2, changeFrequency: "yearly" },
  { path: "/shipping", priority: 0.2, changeFrequency: "yearly" },
  { path: "/refund-policy", priority: 0.2, changeFrequency: "yearly" },
];


export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  const entries: MetadataRoute.Sitemap = STATIC_PATHS.map(({ path, priority, changeFrequency }) => ({
    url: `${SITE_URL}${path}`,
    lastModified: now,
    changeFrequency,
    priority,
  }));

  // Pulled from the blog rather than a hand-kept list. ARTICLE_PATHS had
  // drifted to 23 of the 98 published articles, so three quarters of the
  // writing was absent from the sitemap -- the same drift /articles itself
  // used to have. ARTICLE_PATHS stays as the fallback so a Shopify outage
  // leaves a short sitemap rather than one with no articles at all.
  const articles = await getArticles().catch(() => []);
  const articlePaths = articles.length
    ? articles.map((article) => ({
        path: `/blogs/news/${encodeURIComponent(article.handle)}`,
        lastModified: article.publishedAt ? new Date(article.publishedAt) : now,
      }))
    : ARTICLE_PATHS.map((path) => ({ path, lastModified: now }));

  for (const { path, lastModified } of articlePaths) {
    entries.push({
      url: `${SITE_URL}${path}`,
      lastModified,
      changeFrequency: "yearly",
      priority: 0.5,
    });
  }

  // Clinic registration pages, taken from the live schedule so past clinics
  // drop out of the sitemap on their own.
  const clinics = await getClinics().catch(() => []);
  for (const clinic of clinics) {
    if (!clinic.registerHref || clinic.external) continue;
    if (!clinic.registerHref.startsWith("/pages/")) continue;
    entries.push({
      url: `${SITE_URL}${clinic.registerHref}`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.8,
    });
  }

  if (isShopifyConfigured()) {
    const products = await getProducts(250).catch(() => []);
    for (const product of products) {
      if (!isIndexableProduct(product)) continue;
      entries.push({
        url: `${SITE_URL}/products/${encodeURIComponent(product.handle)}`,
        lastModified: now,
        changeFrequency: "weekly",
        priority: 0.7,
      });
    }
  }

  // A handle can appear twice — a clinic session is both a product and linked
  // from its registration page.
  const seen = new Set<string>();
  return entries.filter((entry) => {
    if (seen.has(entry.url)) return false;
    seen.add(entry.url);
    return true;
  });
}
