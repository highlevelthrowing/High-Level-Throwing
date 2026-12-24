import {
  badgeFile,
  badgeSrc,
  pillStyle,
  TAG_CLASS,
  type Athlete,
  type PillColor,
} from "@/lib/leaderboard";

/**
 * Server-rendered copy of the velocity widget's own leaderboard markup.
 *
 * Built as an HTML string rather than JSX, and injected with
 * dangerouslySetInnerHTML, on purpose. As JSX, React serialises all 200 row and
 * card subtrees into the RSC flight payload so the client can hydrate them --
 * that measured 465KB, 71% of the document, to hydrate markup that is never
 * interactive and that the widget discards the moment it loads. As one opaque
 * string it costs a fraction of that and React never walks it.
 *
 * Every class name, column and pill mirrors velocity-widget.js exactly, because
 * the widget replaces this container's innerHTML when it loads. If the two
 * disagree the table visibly reshapes under the visitor. Keep them in step --
 * see public/vt/README.md.
 *
 * SAFETY: every value below comes from the leaderboard API, which carries
 * athlete-entered names, states and club names. All of it goes through esc()
 * before it reaches the string. Nothing is interpolated raw.
 */

/** Escapes text for an HTML body or a double-quoted attribute. */
function esc(v: unknown): string {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export default function LeaderboardRows({
  athletes,
  pillColors,
}: {
  athletes: Athlete[];
  pillColors: Record<string, PillColor>;
}) {
  // pillStyle only ever returns validated hex, so it is attribute-safe.
  const vel = pillStyle("velocity", pillColors);
  const pro = pillStyle("pro", pillColors);

  const sportPill = (sport: string) => {
    if (sport !== "Baseball" && sport !== "Softball") return esc(sport || "—");
    const key = sport === "Softball" ? "softball" : "baseball";
    return `<span class="vtw-tag" style="${pillStyle(key, pillColors)}">${esc(sport)}</span>`;
  };

  const velPill = (v: number) =>
    `<span class="vtw-tag" style="${vel};font-size:13px;padding:4px 10px;white-space:nowrap">` +
    `<span style="font-weight:800">${esc(v)}</span> mph</span>`;

  const tags = (t?: string[] | null) =>
    !t || !t.length
      ? ""
      : t
          .map((x) => `<span class="vtw-tag ${TAG_CLASS[x] ?? ""}">${esc(x)}</span>`)
          .join("");

  const badge = (a: Athlete) => {
    const file = badgeFile(a.velocity, a.sport);
    if (!file) return "";
    // width/height and lazy match what VelocityBadgeOptimizer applies to the
    // widget's own markup, so the two renders are pixel-identical.
    return (
      `<img class="vtw-badge" src="${esc(badgeSrc(file))}" alt="" width="72" height="72" ` +
      `loading="lazy" decoding="async">`
    );
  };

  const proCell = (a: Athlete) =>
    a.isProAthlete ? `<span class="vtw-tag" style="${pro}">Pro</span>` : "";

  const rows = athletes
    .map(
      (a) =>
        `<tr><td class="vtw-name">${esc(a.name)}` +
        (a.tags && a.tags.length ? `<div style="margin-top:2px">${tags(a.tags)}</div>` : "") +
        `</td>` +
        `<td>${sportPill(a.sport)}</td>` +
        `<td>${esc(a.schoolYear || "—")}</td>` +
        `<td>${esc(a.age)}</td>` +
        `<td>${esc(a.state || "—")}</td>` +
        `<td>${esc(a.organization || "—")}</td>` +
        `<td>${esc(a.throwingArm)}</td>` +
        `<td>${velPill(a.velocity)}</td>` +
        `<td style="text-align:center">${proCell(a)}</td>` +
        `<td style="text-align:center">${badge(a)}</td></tr>`
    )
    .join("");

  const cards = athletes
    .map((a) => {
      let details =
        `<span class="vtw-card-detail" style="padding:0">${sportPill(a.sport)}</span>` +
        `<span class="vtw-card-detail">Class of ${esc(a.schoolYear || "—")}</span>` +
        `<span class="vtw-card-detail">Age: ${esc(a.age)}</span>` +
        `<span class="vtw-card-detail">${esc(a.state || "—")}</span>` +
        `<span class="vtw-card-detail">${esc(a.throwingArm)}</span>`;
      if (a.organization)
        details += `<span class="vtw-card-detail">${esc(a.organization)}</span>`;
      const footer =
        a.isProAthlete || (a.tags && a.tags.length)
          ? `<div style="margin-top:8px">` +
            (a.isProAthlete ? `<span class="vtw-tag" style="${pro};margin-right:4px">Pro</span>` : "") +
            `${tags(a.tags)}</div>`
          : "";
      return (
        `<div class="vtw-card"><div class="vtw-card-top">` +
        `<span class="vtw-card-name">${esc(a.name)}</span>` +
        `<div style="display:flex;align-items:center;gap:6px">${badge(a)}${velPill(a.velocity)}</div>` +
        `</div><div class="vtw-card-details">${details}</div>${footer}</div>`
      );
    })
    .join("");

  const html =
    `<div class="vtw-table-wrap"><table class="vtw-table"><thead><tr>` +
    `<th>Name</th><th>Sport</th><th>Grad Year</th><th>Age</th><th>State</th>` +
    `<th>Team</th><th>Throwing Arm</th><th>Velocity</th><th>Pro</th><th>Club</th>` +
    `</tr></thead><tbody>${rows}</tbody></table></div>` +
    `<div class="vtw-cards">${cards}</div>`;

  return <div dangerouslySetInnerHTML={{ __html: html }} />;
}
