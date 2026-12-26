import type { Metadata } from "next";
import JsonLd from "@/components/JsonLd";
import { breadcrumbs } from "@/lib/schema";
import Image from "next/image";
import Link from "next/link";
import { isShopifyConfigured } from "@/lib/shopify/client";
import { getCollectionProducts } from "@/lib/shopify/products";
import SalePrice from "@/components/SalePrice";
import ShopifySetupNotice from "@/components/ShopifySetupNotice";
import QuickAddButton from "@/components/QuickAddButton";
import ProductListJsonLd from "@/components/ProductListJsonLd";
import { cdnImage } from "@/lib/image";

export const metadata: Metadata = {
  title: "Softball Throwing & Strength Books",
  // The site-wide fallback described the business rather than this page, so
  // every listing shared one snippet in search results and none of them said
  // what was for sale.
  // Was 195 characters, past the point search results display.
  description:
    "Softball throwing and softball strength books — mechanics, movement, arm care, " +
    "velocity and pitching. Instant digital download with video drills.",
  alternates: { canonical: "https://www.highlevelthrowing.com/books" },
};

export default async function BooksPage() {
  if (!isShopifyConfigured()) {
    return <ShopifySetupNotice />;
  }

  const books = await getCollectionProducts("training-book");

  return (
    <section>
      <JsonLd data={breadcrumbs([{ name: "Books", path: "/books" }])} />
      <ProductListJsonLd products={books} name="High Level Throwing® Training Books" path="/books" />
      <div className="section-head">
        <div className="section-tag">Training Books</div>
        <h1>Throwing &amp; Pitching Training Books</h1>
        <p>The High Level Throwing method, written down with video drills & tutorials.</p>
        <p style={{ color: "var(--lime)", fontWeight: 700, fontSize: "0.9rem" }}>
          Every book is an instant digital download — your link is emailed as soon as you check out.
        </p>
      </div>

      {books.length === 0 ? (
        <p style={{ textAlign: "center", color: "var(--muted)" }}>No books found yet — add products to the &quot;training-book&quot; collection in Shopify Admin.</p>
      ) : (
        <div className="product-grid">
          {books.map((book) => (
            <Link href={`/products/${book.handle}`} className="product-card" key={book.id}>
              <div className="thumb">
                {book.featuredImage && (
                  <Image
                    src={cdnImage(book.featuredImage.url, 400)}
                    alt={book.featuredImage.altText ?? book.title}
                    width={400}
                    height={400}
                    unoptimized
                  />
                )}
              </div>
              <div className="body">
                <h3>{book.title}</h3>
                <div className="price">
                  <SalePrice
                    price={book.priceRange.minVariantPrice}
                    compareAt={book.compareAtPriceRange?.minVariantPrice}
                    showBadge={false}
                  />
                </div>
                {book.variants[0] && (
                  <QuickAddButton
                    variantId={book.variants[0].id}
                    availableForSale={book.variants[0].availableForSale}
                    item={{
                      id: book.handle,
                      name: book.title,
                      price: Number(book.priceRange.minVariantPrice.amount),
                      currency: book.priceRange.minVariantPrice.currencyCode,
                    }}
                  />
                )}
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
