import type { Metadata } from "next";
import JsonLd from "@/components/JsonLd";
import { AUSTIN, ORGANIZATION, breadcrumbs } from "@/lib/schema";
import Image from "next/image";
import Link from "next/link";
import TrustedByLogos from "@/components/TrustedByLogos";
import TeamGrid from "@/components/TeamGrid";
import TestimonialSlider from "@/components/TestimonialSlider";
import VideoEmbed from "@/components/VideoEmbed";

export const metadata: Metadata = {
  title: "About Austin Wasserman",
  description:
    "Austin Wasserman and High Level Throwing® — the softball throwing mechanics, " +
    "movement and arm care system used by college softball and baseball programs.",
};

export default function AboutPage() {
  return (
    <>
      {/* AboutPage + Person. Search engines weigh a named, described author
          for coaching advice, and the articles already cite a Person -- this
          gives that reference a page to resolve to. */}
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "AboutPage",
          name: "About High Level Throwing\u00ae",
          url: "https://www.highlevelthrowing.com/about",
          mainEntity: AUSTIN,
          publisher: ORGANIZATION,
        }}
      />
      <JsonLd data={breadcrumbs([{ name: "About", path: "/about" }])} />
      <section className="hero">
        <div className="eyebrow">Who We Are</div>
        <h1>About High Level Throwing®</h1>
        <p>
          Founded &amp; Created by Austin Wasserman, High Level Throwing® works with baseball and softball athletes
          from youth leagues to the pros — building the complete defensive player through arm care, mechanics, and
          data applications.
        </p>
      </section>

      <section id="founder">
        <div className="split">
          <div className="col-media">
            <Image
              src="/images/austin-wasserman.png"
              alt="Austin Wasserman"
              width={600}
              height={750}
              className="media-photo"
              style={{ aspectRatio: "4/5" }}
              unoptimized
            />
            <div className="badge">Founder &amp; Creator</div>
            <p style={{ color: "var(--muted)", fontSize: "0.9rem" }}>
              <a href="mailto:austin@highlevelthrowing.com" style={{ color: "var(--lime)", textDecoration: "underline" }}>
                austin@highlevelthrowing.com
              </a>
            </p>
          </div>
          <div className="col-text">
            <div className="section-tag">Founder</div>
            <h2>Austin Wasserman</h2>
            <p>
              Austin is the Founder &amp; Creator of High Level Throwing® and High Level Pitching®. He&apos;s a
              Strength Coach, Performance Coach and Author from Brooklyn, New York, with 20 years of athlete
              training experience — working with everyone from youth athletes to MLB players across baseball and
              softball.
            </p>
            <ul className="feature-list">
              <li>B.S. in Exercise Science (Strength &amp; Conditioning) — University of Connecticut</li>
              <li>Master&apos;s Degree in Human Nutrition — University of Bridgeport</li>
              <li>Certified Strength &amp; Conditioning Specialist (CSCS), NSCA</li>
              <li>2002 Gatorade Player of the Year, New Hampshire</li>
              <li>Division 1 Baseball — University of New Orleans &amp; University of Connecticut</li>
              <li>Two seasons of professional baseball, including a 2007 championship with the Nashua Pride</li>
            </ul>
            {/* Twenty seconds of Austin saying what HLT is, in his own words.
                Sits with the bio on desktop and stacks under it on phones. */}
            <div className="founder-video">
              <VideoEmbed
                vimeoId="956639755"
                title="Austin Wasserman on High Level Throwing®"
                poster="/images/about-austin-video-poster.jpg"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Its own section above the staff. The poster is Vimeo's own thumbnail
          saved locally, the same way the founder video does it -- VideoEmbed
          renders nothing but a bare play arrow when no poster is passed, and
          i.vimeocdn.com is not an allowed image host here anyway. The iframe is
          only created on click, so the page costs nothing until someone plays. */}
      <section id="about-video" aria-label="High Level Throwing video">
        <div style={{ maxWidth: 880, margin: "0 auto" }}>
          <VideoEmbed
            vimeoId="956690529"
            title="High Level Throwing® — What We Offer"
            poster="/images/about-promo-video-poster.jpg"
          />
        </div>
      </section>

      <section id="staff">
        <div className="section-head">
          <div className="section-tag">Staff</div>
          <h2>Coached by people who&apos;ve done it</h2>
        </div>
        <TeamGrid
          members={[
            {
              name: "Sarah O'Brien",
              role: "Lead HLT Instructor",
              bio: "More than eight seasons at the collegiate level — Texas Lutheran (223-39, five NCAA D3 tournament berths), Houston, and Montana. Based in Salt Lake City, UT, she manages the throwing module for remote online softball athletes.",
              image: "https://cdn.shopify.com/s/files/1/0771/2948/2547/files/Screen_Shot_2023-11-20_at_8.32.05_PM.png?v=1700530336&width=200",
            },
          ]}
        />
      </section>

      <section className="cta-final" style={{ borderBottom: "1px solid var(--border)" }}>
        <h2>Ready to Work With Us?</h2>
        <div className="hero-ctas">
          <Link className="btn btn-primary" href="/contact">
            Schedule a Call
          </Link>
        </div>
      </section>

      <TrustedByLogos />

      {/* Closes the page the same way the home page does: after the founder
          story and the staff, the coaches vouching for the work. No heading --
          each slide names the coach and their program, so one would only
          restate what the reader can see. Same component as /clinics and the
          home page, so the eight testimonials cannot drift apart. */}
      <section id="testimonials" aria-label="What coaches say about High Level Throwing">
        <div className="section-head">
          <div className="section-tag">What Coaches Say</div>
        </div>
        <div style={{ maxWidth: 760, margin: "0 auto" }}>
          <TestimonialSlider />
        </div>
      </section>
    </>
  );
}
