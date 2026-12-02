/**
 * Announcement bar for the USA Softball partnership.
 *
 * Not an <h1>: the page below it already has one, and a second would split the
 * home page's heading signal. Colours are USA Softball's own navy and red
 * rather than the site's lime, so the bar reads as the partner's announcement
 * instead of another site promo.
 *
 * Links straight to USA Softball's release. The URL is the clean canonical one
 * -- the share link it came from carried utm_source=facebook, a campaign id and
 * a 200-character fbclid, which would have credited every click on this site
 * back to their Facebook campaign.
 */
const ANNOUNCEMENT =
  "https://www.usasoftball.com/news/2026/12/02/usa-softball-announces-partnership-with-high-level-throwing-to-advance-athlete-development/";

export default function PartnerBanner() {
  return (
    <a className="partner-banner" href={ANNOUNCEMENT} target="_blank" rel="noopener">
      <span className="partner-banner-kicker">Official Partner</span>
      <span className="partner-banner-title">
        USA Softball Announces Partnership with High Level Throwing to Advance Athlete Development
      </span>
      <span className="partner-banner-cta">Read the announcement &rarr;</span>
    </a>
  );
}
