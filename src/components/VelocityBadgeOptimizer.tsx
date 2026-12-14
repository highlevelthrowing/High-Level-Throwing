"use client";

import { useEffect } from "react";

/**
 * Shrinks the leaderboard's rank badges.
 *
 * The velocity widget builds each badge <img> from its data-api-url, so the
 * eight badge PNGs come straight off the leaderboard host at their full export
 * size -- between 204KB and 315KB each, 1.87MB for the set, for a slot that is
 * 72px wide (48px on phones). A leaderboard with a spread of velocities pulls
 * several of them, on a second origin, while the page is still settling.
 *
 * The widget's own file is served byte-for-byte through /vt/[file] so its SRI
 * hashes still validate, which rules out patching the URLs inside it. So the
 * swap happens here, after it renders: same image, routed through Next's image
 * optimizer at the size it is actually displayed, served same-origin from the
 * edge cache. 256px covers the 72px slot at 3x.
 *
 * A MutationObserver rather than a one-shot pass, because the widget rewrites
 * its whole list on every filter and sport change.
 */
const BADGE_PREFIX = "https://highlevelthrowingleaderboard.com/public/badges/";

function optimize(root: ParentNode) {
  const imgs = root.querySelectorAll<HTMLImageElement>("img.vtw-badge");
  imgs.forEach((img) => {
    // getAttribute, not .src: the property is already absolute, and a second
    // pass over an /_next/image URL would nest one inside another.
    const raw = img.getAttribute("src");
    if (!raw || !raw.startsWith(BADGE_PREFIX)) return;
    img.setAttribute("src", `/_next/image?url=${encodeURIComponent(raw)}&w=256&q=75`);
    // The badges are decorative and far down a long list; neither should block
    // anything the visitor is looking at.
    img.loading = "lazy";
    img.decoding = "async";
    img.width = 72;
    img.height = 72;
  });
}

export default function VelocityBadgeOptimizer() {
  useEffect(() => {
    optimize(document);
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node.nodeType !== Node.ELEMENT_NODE) continue;
          const el = node as Element;
          if (el.matches("img.vtw-badge")) optimize(el.parentNode ?? document);
          else optimize(el);
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);

  return null;
}
