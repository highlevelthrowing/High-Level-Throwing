import type { Metadata } from "next";
import JsonLd from "@/components/JsonLd";
import { ORGANIZATION, breadcrumbs } from "@/lib/schema";
import ContactForm from "@/components/ContactForm";

export const metadata: Metadata = {
  title: "Contact",
  description:
    "Contact High Level Throwing® to book a softball throwing clinic or baseball " +
    "clinic, request a video assessment, or bring throwing development on-site.",
};

export default function ContactPage() {
  return (
    <section>
      {/* ContactPage so the enquiry route is machine-readable, with the
          address Google uses for local results. */}
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ContactPage",
          name: "Contact High Level Throwing\u00ae",
          url: "https://www.highlevelthrowing.com/contact",
          mainEntity: {
            ...ORGANIZATION,
            email: "austin@highlevelthrowing.com",
            address: {
              "@type": "PostalAddress",
              streetAddress: "7000 W Palmetto Park Rd.",
              addressLocality: "Boca Raton",
              addressRegion: "FL",
              postalCode: "33433",
              addressCountry: "US",
            },
            contactPoint: {
              "@type": "ContactPoint",
              contactType: "customer service",
              email: "austin@highlevelthrowing.com",
              areaServed: "US",
              availableLanguage: "English",
            },
          },
        }}
      />
      <JsonLd data={breadcrumbs([{ name: "Contact", path: "/contact" }])} />
      <div className="section-head">
        <div className="section-tag">Contact</div>
        <h1>Get In Touch</h1>
        <p>Our team is here to help you improve your Strength, Throwing &amp; Pitching Performance!</p>
      </div>

      <div className="split">
        <div className="col-text">
          <ContactForm />
        </div>

        <div className="contact-info-card">
          <div className="contact-info-row">
            <div className="contact-info-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M4 4h16v16H4z" opacity="0" />
                <path d="M22 6 12 13 2 6" />
                <path d="M2 6h20v12H2z" />
              </svg>
            </div>
            <div>
              <h4>General Inquiries</h4>
              <a href="mailto:austin@highlevelthrowing.com">austin@highlevelthrowing.com</a>
            </div>
          </div>
          {/* Shown so people can write in directly — the form itself does not
              copy this address. */}
          <div className="contact-info-row">
            <div className="contact-info-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M4 4h16v16H4z" opacity="0" />
                <path d="M22 6 12 13 2 6" />
                <path d="M2 6h20v12H2z" />
              </svg>
            </div>
            <div>
              <h4>Clinic Inquiries</h4>
              <a href="mailto:highlevelthrowinghlt@gmail.com">highlevelthrowinghlt@gmail.com</a>
            </div>
          </div>
          <div className="contact-info-row">
            <div className="contact-info-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 10c0 6-9 12-9 12s-9-6-9-12a9 9 0 0 1 18 0Z" />
                <circle cx="12" cy="10" r="3" />
              </svg>
            </div>
            <div>
              <h4>Address</h4>
              <p>7000 W Palmetto Park Rd., Boca Raton, FL 33433</p>
            </div>
          </div>
          {/* Schools and booster clubs buy on a purchase order, not a card at
              checkout. Saying so here is what starts the conversation. */}
          <div className="contact-info-row">
            <div className="contact-info-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M4 3h12l4 4v14H4z" />
                <path d="M8 9h8M8 13h8M8 17h5" />
              </svg>
            </div>
            <div>
              <h4>Schools &amp; Teams</h4>
              <p>Purchase Orders, Invoices &amp; Booster Club payments accepted.</p>
              <a href="mailto:austin@highlevelthrowing.com?subject=Schools%20%26%20Teams%20enquiry">
                Request a Quote or Invoice
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
