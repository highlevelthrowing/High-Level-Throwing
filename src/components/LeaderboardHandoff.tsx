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
      if (done || !widgetHasRows()) return false;
      done = true;
      widget.style.removeProperty("display");
      ssr.remove();
      stop();
      return true;
    };

    const observer = new MutationObserver(() => void swap());

    /**
     * The observer alone is not enough. A load where it missed the mutation
     * left the widget revealed and the server copy still in place -- two
     * leaderboards, 200 rows. Polling costs nothing and removes that failure
     * mode entirely; the observer just makes the usual case instant.
     */
    const poll = setInterval(() => void swap(), 200);

    /**
     * Last resort. Reveal the widget so its filters and any error are
     * reachable -- but only drop the server rows if the widget actually has
     * rows to replace them with. Revealing without removing is what produced
     * the duplicate, so the two are never separated when real rows exist.
     */
    const failsafe = setTimeout(() => {
      if (done) return;
      if (!swap()) {
        widget.style.removeProperty("display");
        stop();
      }
    }, 12000);

    function stop() {
      observer.disconnect();
      clearInterval(poll);
      clearTimeout(failsafe);
    }

    observer.observe(widget, { childList: true, subtree: true });
    swap(); // the widget may have finished before this effect ran

    return stop;
  }, []);

  return null;
}
