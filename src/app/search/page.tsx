import type { Metadata } from "next";
import SimpleEmbed from "@/components/SimpleEmbed";

export const metadata: Metadata = {
  title: "Search",
};

export default function SearchPage() {
  // The results themselves come from the Shopify theme through the embed, which
  // carries no <h1> of its own -- so this page had no heading at all. The
  // heading belongs out here either way: it describes the page, not the frame.
  return (
    <section>
      <div className="section-head">
        <div className="section-tag">Search</div>
        <h1>Search High Level Throwing</h1>
      </div>
      <SimpleEmbed embedKey="search" iframeTitle="Search" />
    </section>
  );
}
