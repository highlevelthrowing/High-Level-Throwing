import type { Metadata } from "next";
import JsonLd from "@/components/JsonLd";
import { breadcrumbs } from "@/lib/schema";
import Link from "next/link";
import TrustedByLogos from "@/components/TrustedByLogos";
import ClinicSchedule from "@/components/ClinicSchedule";
import ClinicWaitlist from "@/components/ClinicWaitlist";
import VideoEmbed from "@/components/VideoEmbed";
import TestimonialSlider from "@/components/TestimonialSlider";

export const metadata: Metadata = {
  title: "Softball Throwing Clinics & Camps",
  // Was 255 characters, so search results cut it off mid-sentence.
  description:
    "Book softball clinics, baseball clinics and softball camps for your league, " +
    "travel organization or facility — softball mechanics, development and velocity.",
};

export default function Clinics() {
  return (
    <>
      <JsonLd data={breadcrumbs([{ name: "Clinics", path: "/clinics" }])} />
      <section className="hero">
        <div className="eyebrow">For Baseball & Softball Teams, Organizations and Training Facilities</div>
        <h1>
          Bring our Nationally Recognized Baseball &amp; Softball High Level Throwing®{" "}
          <em style={{ color: "var(--lime)" }}>Clinics</em> to your Athletes and Coaches!
        </h1>
        <p>
          Foundational and Advanced in-person softball and baseball throwing clinics delivered directly to your Rec
          League, Travel Organization, or Training Facility.
        </p>
        <div className="hero-ctas">
          <Link className="btn btn-primary" href="/contact">
            Schedule a Clinic!
          </Link>
          <a className="btn btn-outline" href="#clinic-waitlist">
            Request a Clinic in Your Area
          </a>
          <a className="btn btn-outline" href="#model">
            See How It Works
          </a>
        </div>
      </section>

      <section id="videos">
        <div className="section-head">
          <div className="section-tag">See It In Action</div>
          <h2>Watch a Clinic Up Close</h2>
          <p>A look at what a High Level Throwing® clinic looks like on-site.</p>
        </div>
        <div className="video-grid">
          <VideoEmbed
            vimeoId="375431966"
            title="High Level Throwing® Clinic: Training Video"
            poster="https://i.vimeocdn.com/video/834204228-a2acec68baba15ca3db1411597eab2be81eb85801183ae394e5bdbba445d8c24-d_295x166"
          />
          <VideoEmbed
            vimeoId="1061105417"
            title="High Level Throwing® Clinic Highlights"
            poster="https://cdn.shopify.com/s/files/1/0771/2948/2547/files/Screen_Shot_2025-05-15_at_10.28.06_PM.png?v=1747362497&width=1500"
          />
        </div>
      </section>

      <section id="schedule">
        <div className="section-head">
          <div className="section-tag">Clinic Schedule</div>
          <h2>Upcoming Clinics</h2>
          <p>See where High Level Throwing® is headed next and find a clinic near you.</p>
        </div>
        <ClinicSchedule />
        <div className="clinic-schedule-cta">
          <a className="btn btn-primary" href="#clinic-waitlist">
            Don&apos;t See Your City? Request a Clinic
          </a>
        </div>
      </section>


      <section id="model">
        <div className="section-head">
          <div className="section-tag">How It Works</div>
          <h2>Simple to Add During the Year</h2>
          <p>
            Programs that bring in HLT clinics see stronger, faster and more efficient throws, with arm care
            techniques that last!
          </p>
        </div>
        <div className="steps">
          <div className="step">
            <div className="step-num">1</div>
            <h3>Pick your Clinic Type</h3>
            <p>
              Confirm a clinic date and choose Foundational, Advanced, or both — based on what your athletes and
              coaches need this season.
            </p>
            <p style={{ marginTop: 14 }}>A 1-day clinic session will allow for 4 sessions.</p>
          </div>
          <div className="step">
            <div className="step-num">2</div>
            <h3>Facility/Field & Equipment Requirements</h3>
            <p>Host provides location, bucket of softballs or baseballs and nets/screens if needed.</p>
            <p style={{ marginTop: 14 }}>
              If your facility has cement walls or hard surfaces to throw into, that can be useful for our lightning
              ball plyos and specific arm care drills.
            </p>
          </div>
          <div className="step">
            <div className="step-num">3</div>
            <h3>Marketing, Registration/Payments, Travel</h3>
            <p>
              Once we confirm a clinic date and the methods of registration and payment, we work together to market
              the clinic. The host is responsible for marketing to their teams and athletes.
            </p>
            <p style={{ marginTop: 14 }}>
              Most organizations build this clinic cost into their annual fees, so athletes already have their arm
              care training fee built in each year.
            </p>
            <p style={{ marginTop: 14 }}>*We book our own travel at no extra cost to you.</p>
          </div>
        </div>
      </section>

      <section id="details">
        <div className="split">
          <div className="col-text">
            <div className="section-tag">Clinics · On-Site Sessions</div>
            <h2>On-site sessions for your athletes and coaches</h2>
            <p>
              Founder Austin Wasserman and lead instructor Sarah O&apos;Brien bring HLT directly to your facility —
              one visit can reach an entire travel org, rec league, or college roster at once, making it easy to
              build HLT into your program.
            </p>
            <ul className="feature-list">
              <li>Foundational Sessions — softball throwing drills, arm care, and overhand throwing fundamentals</li>
              <li>Advanced Sessions — deeper mechanics, softball throwing drills, and position based training</li>
              <li>Built for Rec Leagues, Travel Orgs & Training Facilities</li>
              <li>Baseball and softball athletes and coaches, all ages</li>
              <li>
                Athletes ages 13+ are eligible to join the{" "}
                <Link href="/leaderboard" style={{ color: "var(--lime)", textDecoration: "underline" }}>
                  HLT Leaderboard
                </Link>
              </li>
              <li>
                Athletes also get access to{" "}
                <a
                  href="https://ntangible.co/"
                  target="_blank"
                  rel="noopener"
                  style={{ color: "var(--lime)", textDecoration: "underline" }}
                >
                  NTangible&apos;s Mental Performance Clutch Factor Assessment
                </a>{" "}
                — at no extra cost
              </li>
              <li>Athletes also receive the digital training guide via email to continue their development!</li>
            </ul>
            <Link className="btn btn-primary" href="/contact">
              Book a Clinic for Your Program
            </Link>
          </div>
          <div className="col-media">
            <TestimonialSlider />
            <div className="badge">Foundational + Advanced Sessions</div>
            <p style={{ color: "var(--muted)", fontSize: "0.9rem", marginBottom: 18 }}>
              We can price by Team Rate or Individual Registrations.
            </p>
            <div
              style={{
                fontSize: "0.75rem",
                fontWeight: 800,
                letterSpacing: "0.5px",
                textTransform: "uppercase",
                color: "var(--muted)",
                marginBottom: 6,
              }}
            >
              Individual
            </div>
            <div className="big-price">
              <span className="price-blur">$160</span> <span style={{ fontSize: "1.4rem" }}>per player</span>
              <small>max 18 athletes per session</small>
            </div>
            <div className="divider" />
            <div
              style={{
                fontSize: "0.75rem",
                fontWeight: 800,
                letterSpacing: "0.5px",
                textTransform: "uppercase",
                color: "var(--muted)",
                marginBottom: 6,
              }}
            >
              Team
            </div>
            <div className="big-price" style={{ fontSize: "1.6rem" }}>
              <span className="price-blur">$2,000 / team</span>
              <small>up to 18 players + 3 coaches</small>
            </div>
            <div className="divider" />
            <div className="big-price" style={{ fontSize: "1.6rem" }}>
              <span className="price-blur">20%</span>
              <small>revenue share kickback to the host</small>
            </div>
            <div className="divider" />
            <div
              style={{
                background: "rgba(198,255,46,0.1)",
                border: "1px solid rgba(198,255,46,0.4)",
                borderRadius: 12,
                padding: "14px 18px",
                marginTop: 18,
              }}
            >
              <p style={{ color: "var(--lime)", fontWeight: 800, fontSize: "0.9rem", margin: 0 }}>
                Minimum of <span className="price-blur">48</span> athletes required to host a clinic.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="cta-final" style={{ borderBottom: "1px solid var(--border)" }}>
        <h2>Ready to Bring HLT On-Site?</h2>
        <div className="hero-ctas">
          <Link className="btn btn-primary" href="/contact">
            Schedule a Call
          </Link>
        </div>
      </section>

      <section id="clinic-waitlist">
        <ClinicWaitlist />
      </section>

      <TrustedByLogos />
    </>
  );
}
