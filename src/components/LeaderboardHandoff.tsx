"use client";

import { useEffect } from "react";

/**
 * Hands the leaderboard over from the server-rendered rows to the live widget
 * without the content ever disappearing.
 *
 * The widget does not render progressively. On init it overwrites its
 * container with its own shell and a "Loading..." row, and only fills in real
 * rows when three API calls come back. So simply server-rendering into that
 * container produced: rows instantly -> blank "Loading..." for about a second
 * -> rows again. A flash of *disappearing* content is worse than a single
 * wait, so the two renders are kept apart instead.
 *
 * The server rows live in their own element. The widget's container starts
 * hidden and is revealed only once it has actually painted rows -- at which
 * moment the server copy is removed. One swap, no gap, and nothing moves on
 * the page because the two renders use identical markup.
 *
 * If the widget never loads or its API is down, the server rows simply stay.
 * That is a better failure than today's empty frame.
 */
const SSR_ID = "vt-ssr-leaderboard";
const WIDGET_ID = "vt-leaderboard-block";

export default function LeaderboardHandoff() {
  useEffect(() => {
    const ssr = document.getElementById(SSR_ID);
    const widget = document.getElementById(WIDGET_ID);
    if (!ssr || !widget) return;

    /** A real row, not the widget's "Loading..." / "No submissions yet" placeholder. */
    const widgetHasRows = () =>
      widget.querySelectorAll(".vtw-table tbody tr").length > 0 &&
      !widget.querySelector(".vtw-empty");

    let done = false;
    const swap = () => {
      if (done || !widgetHasRows()) return;
      done = true;
      widget.style.removeProperty("display");
      ssr.remove();
      observer.disconnect();
      clearTimeout(failsafe);
    };

    const observer = new MutationObserver(swap);
    observer.observe(widget, { childList: true, subtree: true });
    swap(); // in case the widget finished before this effect ran

    // If the widget never produces rows -- script blocked, API down -- show it
    // anyway so its filters and any error message are reachable, and keep the
    // server rows rather than leaving the visitor with nothing.
    const failsafe = setTimeout(() => {
      if (done) return;
      widget.style.removeProperty("display");
      observer.disconnect();
    }, 12000);

    return () => {
      observer.disconnect();
      clearTimeout(failsafe);
    };
  }, []);

  return null;
}
