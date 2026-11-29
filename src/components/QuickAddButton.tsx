"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addToCart } from "@/lib/shopify/cart";
import { trackAddToCart } from "@/lib/tracking";

export default function QuickAddButton({
  variantId,
  availableForSale,
  item,
}: {
  variantId: string;
  availableForSale: boolean;
  /**
   * The product behind the button. Optional only so an existing caller cannot
   * break; every grid passes it, because without it an add from a listing is
   * invisible to Meta, Google and Vercel while the same add from the product
   * page is reported -- which makes the whole funnel under-count.
   */
  item?: { id: string; name: string; price: number; currency: string };
}) {
  const [isPending, startTransition] = useTransition();
  const [added, setAdded] = useState(false);
  const router = useRouter();

  function handleClick(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    startTransition(async () => {
      await addToCart(variantId, 1);
      if (item) trackAddToCart({ ...item, quantity: 1 });
      setAdded(true);
      router.refresh();
    });
  }

  return (
    <button
      type="button"
      className="quick-add-btn"
      onClick={handleClick}
      disabled={!availableForSale || isPending}
    >
      {!availableForSale ? "Sold Out" : isPending ? "Adding…" : added ? "Added ✓" : "Add to Cart"}
    </button>
  );
}
