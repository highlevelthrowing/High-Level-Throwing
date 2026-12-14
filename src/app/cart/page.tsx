import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { isShopifyConfigured } from "@/lib/shopify/client";
import { getCart, removeCartLine, updateCartLine } from "@/lib/shopify/cart";
import { formatPrice } from "@/lib/format";
import ShopifySetupNotice from "@/components/ShopifySetupNotice";
import CheckoutButton from "@/components/CheckoutButton";
import { cdnImage } from "@/lib/image";

export const metadata: Metadata = {
  title: "Cart",
};

// The store has Shop Pay's universal redirect switched on, so a plain checkout
// link bounces the buyer to shop.app instead of the store's own checkout. This
// flag keeps them on Shopify's current checkout; Shop Pay is still offered
// there as a payment option.
function storeCheckoutUrl(checkoutUrl: string): string {
  try {
    const url = new URL(checkoutUrl);
    url.searchParams.set("skip_shop_pay", "true");
    return url.toString();
  } catch {
    return checkoutUrl;
  }
}

export default async function CartPage() {
  if (!isShopifyConfigured()) {
    return <ShopifySetupNotice />;
  }

  const cart = await getCart();

  if (!cart || cart.lines.length === 0) {
    return (
      <section>
        <div className="cart-empty">
          <h1 style={{ marginBottom: 12, color: "var(--text)", fontSize: "clamp(1.4rem, 3vw, 1.8rem)" }}>
            Your cart is empty
          </h1>
          <p style={{ marginBottom: 24 }}>Browse gear and training tools to get started.</p>
          <Link className="btn btn-primary" href="/shop">
            Go to Shop
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section>
      <div className="section-head" style={{ marginBottom: 32 }}>
        <div className="section-tag">Your Cart</div>
        <h1>Review &amp; Checkout</h1>
      </div>
      <div style={{ maxWidth: 720, margin: "0 auto" }}>
        {cart.lines.map((line) => (
          <div className="cart-line" key={line.id}>
            {line.merchandise.image && (
              <Image
                src={cdnImage(line.merchandise.image.url, 160)}
                alt={line.merchandise.image.altText ?? line.merchandise.product.title}
                width={80}
                height={80}
                unoptimized
              />
            )}
            <div className="cart-line-info">
              <h4>{line.merchandise.product.title}</h4>
              <div className="variant">{line.merchandise.title}</div>
              <form action={updateCartLine.bind(null, line.id, line.quantity + 1)} style={{ display: "inline" }}>
                <button type="submit" className="remove-link" style={{ marginRight: 12 }}>
                  + qty
                </button>
              </form>
              {line.quantity > 1 && (
                <form action={updateCartLine.bind(null, line.id, line.quantity - 1)} style={{ display: "inline" }}>
                  <button type="submit" className="remove-link" style={{ marginRight: 12 }}>
                    − qty
                  </button>
                </form>
              )}
              <span style={{ color: "var(--muted)", fontSize: "0.85rem", marginRight: 12 }}>Qty {line.quantity}</span>
              <form action={removeCartLine.bind(null, line.id)} style={{ display: "inline" }}>
                <button type="submit" className="remove-link">
                  Remove
                </button>
              </form>
            </div>
            <div className="cart-line-price">
              {formatPrice(line.cost.totalAmount.amount, line.cost.totalAmount.currencyCode)}
            </div>
          </div>
        ))}

        <div className="cart-summary">
          <div className="cart-summary-row">
            <span>Subtotal</span>
            <span>{formatPrice(cart.cost.subtotalAmount.amount, cart.cost.subtotalAmount.currencyCode)}</span>
          </div>
          <div className="cart-summary-row total">
            <span>Total</span>
            <span>{formatPrice(cart.cost.totalAmount.amount, cart.cost.totalAmount.currencyCode)}</span>
          </div>
          <CheckoutButton
            href={storeCheckoutUrl(cart.checkoutUrl)}
            currency={cart.cost.totalAmount.currencyCode}
            total={Number(cart.cost.totalAmount.amount)}
            items={cart.lines.map((line) => ({
              id: line.merchandise.product.handle,
              name: line.merchandise.product.title,
              price: Number(line.cost.totalAmount.amount) / Math.max(line.quantity, 1),
              currency: line.cost.totalAmount.currencyCode,
              quantity: line.quantity,
            }))}
          />
        </div>
      </div>
    </section>
  );
}
