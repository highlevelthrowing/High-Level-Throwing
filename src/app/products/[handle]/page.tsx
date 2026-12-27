import type { Metadata } from "next";
import { isIndexableProduct } from "@/lib/indexable";
import { notFound } from "next/navigation";
import { isShopifyConfigured } from "@/lib/shopify/client";
import { getProductByHandle } from "@/lib/shopify/products";
import SalePrice from "@/components/SalePrice";
import { SITE_URL, metaDescription } from "@/lib/site";
import ShopifySetupNotice from "@/components/ShopifySetupNotice";
import AddToCart from "@/components/AddToCart";
import ProductGallery from "@/components/ProductGallery";
import TrackProductView from "@/components/TrackProductView";
import JsonLd from "@/components/JsonLd";
import PairsWith from "@/components/PairsWith";

/**
 * Partner guides that are UNLISTED in Shopify.
 *
 * UNLISTED keeps a product out of collections, search and the sitemap, but the
 * URL still answers 200 -- which is the point, because the link is emailed to
 * the partner's athletes. What UNLISTED does NOT do is stop a search engine
 * indexing the page once it finds the URL, and this storefront was also
 * emitting a self-referencing canonical for each one, which actively invites
 * indexing. These are distributed to USA Softball and FAU athletes, not sold,
 * so they carry noindex while the URL keeps working for the people holding it.
 */
const UNLISTED_PARTNER_GUIDES = new Set([
  "high-level-throwing-x-usa-softball-hpp-athlete-throwing-guide",
  "high-level-throwing-x-usa-softball-team-throwing-program",
  "high-level-throwing-x-fau-digital-throwing-guide",
]);

export async function generateMetadata({
  params,
}: {
  params: Promise<{ handle: string }>;
}): Promise<Metadata> {
  if (!isShopifyConfigured()) return { title: "Shop" };
  const { handle } = await params;
  const product = await getProductByHandle(handle);
  if (!product) return { title: "Product" };

  // Shopify's SEO description when the Admin listing sets one, otherwise fall
  // back to the body copy as before. Without this the hand-written listing in
  // Admin was ignored and every page showed marketing copy cut mid-sentence.
  const description =
    product.seo?.description?.trim() || metaDescription(product.description || product.descriptionHtml);
  const title = product.seo?.title?.trim() || product.title;
  const image = product.featuredImage?.url;
  const url = `${SITE_URL}/products/${encodeURIComponent(product.handle)}`;

  // Dead clinic sessions carry noindex. Dropping them from the sitemap stops
  // Google finding new ones; noindex is what clears out what it already has.
  // Same rule as the sitemap, from one place, so the two cannot disagree.
  const unlisted = UNLISTED_PARTNER_GUIDES.has(product.handle) || !isIndexableProduct(product);

  return {
    /**
     * A deliberate SEO title owns the whole tag; the product's own name still
     * goes through the layout template.
     *
     * The template prepends "High Level Throwing® | " -- 23 of the ~60
     * characters Google shows. On a brand search that is fine, the searcher
     * already knows the name. On "pitching bands" it spends a third of the
     * headline before saying anything the searcher typed, which is how that
     * query took 306 impressions and one click. Where an SEO title is set in
     * Shopify it leads with the search term and carries the brand itself, so
     * `absolute` keeps the template from pushing it out of view.
     */
    title: product.seo?.title?.trim() ? { absolute: product.seo.title.trim() } : title,
    description,
    // A canonical on a noindex page tells Google the page is the preferred
    // version of itself, which is the opposite of the intent here.
    // The root layout sets alternates.canonical for every route, so an unlisted
    // guide has to null it explicitly -- a canonical on a noindex page tells
    // Google the page is the preferred version of itself.
    ...(unlisted
      ? {
          robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
          alternates: { canonical: null },
        }
      : { alternates: { canonical: url } }),
    openGraph: {
      type: "website",
      url,
      title,
      description,
      images: image ? [{ url: image, alt: product.featuredImage?.altText ?? product.title }] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: image ? [image] : undefined,
    },
  };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ handle: string }>;
}) {
  if (!isShopifyConfigured()) {
    return <ShopifySetupNotice />;
  }

  const { handle } = await params;
  const product = await getProductByHandle(handle);

  if (!product) {
    notFound();
  }

  const galleryMedia =
    product.media.length > 0
      ? product.media
      : (product.images.length > 0 ? product.images : [product.featuredImage])
          .filter((image): image is NonNullable<typeof image> => image !== null)
          .map((image) => ({ type: "IMAGE" as const, image }));

  // Books and programs are delivered as files by Shopify's digital downloads
  // app the moment an order is paid, so say so before checkout rather than
  // leaving buyers wondering what ships.
  const isDigital =
    product.productType === "Books" ||
    product.productType === "Programs" ||
    product.tags.includes("Training Books");

  const inStock = product.variants.some((v) => v.availableForSale);
  const productUrl = `${SITE_URL}/products/${encodeURIComponent(product.handle)}`;

  return (
    <section>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Product",
          name: product.title,
          description: metaDescription(product.description || product.descriptionHtml),
          image: (product.images.length > 0
            ? product.images
            : [product.featuredImage].filter(Boolean)
          ).map((img) => img!.url),
          brand: { "@type": "Brand", name: "High Level Throwing®" },
          url: productUrl,
          offers: {
            "@type": "Offer",
            url: productUrl,
            price: product.priceRange.minVariantPrice.amount,
            priceCurrency: product.priceRange.minVariantPrice.currencyCode,
            availability: inStock
              ? "https://schema.org/InStock"
              : "https://schema.org/OutOfStock",
            itemCondition: "https://schema.org/NewCondition",
            seller: { "@type": "Organization", name: "High Level Throwing®" },
          },
        }}
      />
      <TrackProductView
        title={product.title}
        handle={product.handle}
        price={Number(product.priceRange.minVariantPrice.amount)}
        currency={product.priceRange.minVariantPrice.currencyCode}
        image={product.featuredImage?.url ?? null}
      />
      <div className="pdp">
        <ProductGallery media={galleryMedia} title={product.title} />
        <div>
          <h1 className="pdp-title">{product.title}</h1>
          <div className="pdp-price">
            <SalePrice
              price={product.priceRange.minVariantPrice}
              compareAt={product.compareAtPriceRange?.minVariantPrice}
            />
          </div>
          {isDigital && (
            <div className="pdp-digital">
              <strong>Instant digital download</strong>
              <span>
                Your download link is emailed the moment your order goes through — nothing ships. Check your spam
                folder if it hasn&apos;t arrived in a few minutes.
              </span>
            </div>
          )}
          {product.descriptionHtml && (
            <div className="pdp-desc" dangerouslySetInnerHTML={{ __html: product.descriptionHtml }} />
          )}
          <AddToCart
            variants={product.variants}
            // Spot counts and the 18-per-session cap are clinic language; they
            // make no sense on a book or a set of plyo balls.
            isClinicSession={/^hlt-clinic/i.test(product.handle)}
            product={{
              title: product.title,
              handle: product.handle,
              image: product.featuredImage?.url ?? null,
            }}
            collectsAthleteDetails={
              product.productType === "Session" || product.tags.includes("Sessions")
            }
          />
        </div>
      </div>

      <PairsWith handle={product.handle} productType={product.productType} tags={product.tags} />
    </section>
  );
}
