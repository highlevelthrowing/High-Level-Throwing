import { getPage } from "@/lib/shopify/pages";
import { isShopifyConfigured } from "@/lib/shopify/client";

export default async function ShopifyPageContent({
  handle,
  heading,
  tag,
}: {
  handle: string;
  heading: string;
  tag: string;
}) {
  const page = isShopifyConfigured() ? await getPage(handle).catch(() => null) : null;

  return (
    <section>
      <div className="section-head">
        <div className="section-tag">{tag}</div>
        {/* h1, not h2: this is the only heading these pages have and it is the
            page's own title. `.section-head h1` and `.section-head h2` carry
            identical styling, so this changes the markup and nothing else. */}
        <h1>{heading}</h1>
      </div>
      {page?.body ? (
        <div className="policy-body" dangerouslySetInnerHTML={{ __html: page.body }} />
      ) : (
        <p style={{ textAlign: "center", color: "var(--muted)" }}>
          This content is temporarily unavailable. Please{" "}
          <a href="/contact" style={{ color: "var(--lime)", textDecoration: "underline" }}>
            contact us
          </a>{" "}
          if you need it right away.
        </p>
      )}
    </section>
  );
}
