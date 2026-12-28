"use client";

import { useEffect } from "react";

/**
 * Hands the leaderboard over from the server-rendered rows to the live widget.
 *
 * The widget is not progressive: on init it replaces its container with a
 * shell -- filters, search box, an empty table -- and only fills in rows once
 * three API calls return. Hiding the whole container until rows arrived meant
 * the filters and the search box were missing for that entire wait, which on a
 * slow connection ran to half a minute. Showing it immediately instead meant a
 * blank "Loading..." table sitting under the server rows.
 *
 * So the split is now by part, not by whole:
 *
 *  - The widget's SHELL is shown as soon as the script has built it, so the
 *    search box and filters are usable without waiting on any network call.
 *  - The widget's own empty TABLE and CARDS stay hidden, and the server rows
 *    fill that space, until the widget actually has rows to show.
 *
 * One swap, no gap, no dead controls. If the widget never loads or its API is
 * down, the server rows simply stay -- a better failure than an empty frame.
 */
const SSR_ID = "vt-ssr-leaderboard";
const WIDGET_ID = "vt-leaderboard-block";
/** Hides only the widget's own rows. Defined in globals.css. */
const ROWS_HIDDEN = "vt-rows-pending";

export default function LeaderboardHandoff() {
  useEffect(() => {
    const ssr = document.getElementById(SSR_ID);
    const widget = document.getElementById(WIDGET_ID);
    if (!ssr || !widget) return;

    /** The shell exists once the widget has written its filters into the page. */
    const shellReady = () => !!widget.querySelector("#vtw-search");

    /** Real rows, not the widget's "Loading..." / "No submissions yet" placeholder. */
    const widgetHasRows = () =>
      widget.querySelectorAll(".vtw-table tbody tr").length > 0 &&
      !widget.querySelector(".vtw-empty");

    let shellShown = false;
    let done = false;

    const tick = () => {
      // Step one: reveal the controls the moment they exist, keeping the
      // widget's empty table hidden so it does not duplicate the server rows.
      if (!shellShown && shellReady()) {
        shellShown = true;
        widget.classList.add(ROWS_HIDDEN);
        widget.style.removeProperty("display");
      }
      // Step two: once real rows land, drop the server copy and unhide them.
      if (!done && widgetHasRows()) {
        done = true;
        widget.classList.remove(ROWS_HIDDEN);
        ssr.remove();
        stop();
        return true;
      }
      return false;
    };

    const observer = new MutationObserver(() => void tick());

    /**
     * The observer alone is not enough. A load where it missed the mutation
     * left the widget revealed and the server copy still in place -- two
     * leaderboards, 200 rows. Polling costs nothing and removes that failure
     * mode entirely; the observer just makes the usual case instant.
     */
    const poll = setInterval(() => void tick(), 150);

    /**
     * Last resort. Show the widget whatever state it reached, so its filters
     * and any error message are reachable -- but only drop the server rows if
     * it actually has rows to replace them with. Revealing without removing is
     * what produced the duplicate, so the two are never separated.
     */
    const failsafe = setTimeout(() => {
      if (done) return;
      if (!tick()) {
        widget.classList.add(ROWS_HIDDEN);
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
    tick(); // the widget may have finished before this effect ran

    return stop;
  }, []);

  return null;
}
