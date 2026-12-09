/**
 * SSR HTML pages & dynamic SVG badges for MailPulse x402.
 */

import {
  CANONICAL_URL,
  EVM_PAYMENT_CHAINS,
  GUIDE_SLUGS,
  HUB_URL,
  PAYMENT_PORTAL,
  PAYPAL_URL,
  PAY_TO_ADDRESS,
  PRICING,
  REPO_URL,
  SERVICE_NAME,
} from "./config.js";

function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function layoutHtml({ title, description, canonicalPath = "/", jsonLd = null, body }) {
  const canonical = `${CANONICAL_URL}${canonicalPath}`;
  const ogImg = `${CANONICAL_URL}/og.png`;
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}" />
  <meta name="author" content="Gewenbo" />
  <meta name="robots" content="index, follow" />
  <meta name="theme-color" content="#0f172a" />
  <link rel="icon" href="/icon.svg" type="image/svg+xml" />
  <link rel="canonical" href="${esc(canonical)}" />
  <link rel="alternate" hreflang="en" href="${esc(canonical)}" />
  <link rel="alternate" hreflang="zh-CN" href="${esc(canonical)}" />
  <link rel="alternate" hreflang="x-default" href="${esc(canonical)}" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="Psyverse" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(description)}" />
  <meta property="og:url" content="${esc(canonical)}" />
  <meta property="og:image" content="${esc(ogImg)}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(title)}" />
  <meta name="twitter:description" content="${esc(description)}" />
  <meta name="twitter:image" content="${esc(ogImg)}" />
  <script src="https://dashboard.psyverse.fun/tracker.js" defer></script>
  ${jsonLd ? `<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>` : ""}
  <style>
    :root {
      --bg: #070b14;
      --card: #0f172a;
      --border: #1e293b;
      --ink: #f8fafc;
      --muted: #94a3b8;
      --accent: #38bdf8;
      --green: #10b981;
      --amber: #f59e0b;
      --red: #ef4444;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 64px 18px 64px;
      background: radial-gradient(circle at top right, #0c2340 0%, var(--bg) 52%);
      color: var(--ink);
      font-family: ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      line-height: 1.58;
    }
    .wrap { max-width: 1060px; margin: 0 auto; }
    a { color: var(--accent); text-decoration: none; }
    a:hover { text-decoration: underline; }
    header.nav {
      display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center;
      gap: 12px; padding-bottom: 18px; border-bottom: 1px solid var(--border); margin-bottom: 26px;
    }
    .brand { font-weight: 800; font-size: 18px; letter-spacing: -0.02em; color: var(--ink); }
    .navlinks { display: flex; flex-wrap: wrap; gap: 14px; font-size: 14px; }
    .hero {
      background: linear-gradient(135deg, rgba(15,23,42,0.95), rgba(12,35,64,0.85));
      border: 1px solid var(--border); border-radius: 16px; padding: 28px; margin-bottom: 24px;
    }
    .pill {
      display: inline-block; font-size: 12px; font-weight: 700; letter-spacing: 0.04em;
      padding: 4px 10px; border-radius: 999px; background: rgba(56,189,248,0.14); color: var(--accent);
      margin-bottom: 10px;
    }
    h1 { font-size: clamp(26px, 4vw, 38px); line-height: 1.15; margin: 0 0 12px; letter-spacing: -0.02em; }
    h2 { font-size: 22px; margin: 0 0 12px; }
    h3 { font-size: 17px; margin: 0 0 8px; }
    p.lead { font-size: 16px; color: #cbd5e1; margin: 0 0 18px; max-width: 820px; }
    .cta-row { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 14px; }
    .btn {
      display: inline-flex; align-items: center; justify-content: center; gap: 8px;
      padding: 10px 16px; border-radius: 10px; font-weight: 700; font-size: 14px;
      border: 1px solid var(--border); cursor: pointer; background: #1e293b; color: var(--ink);
    }
    .btn.primary { background: var(--accent); color: #061325; border-color: var(--accent); }
    .btn.green { background: var(--green); color: #052e16; border-color: var(--green); }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(290px, 1fr)); gap: 16px; margin-bottom: 24px; }
    .card {
      background: var(--card); border: 1px solid var(--border); border-radius: 14px; padding: 20px;
    }
    label { display: block; font-size: 13px; color: var(--muted); margin: 10px 0 4px; }
    input, textarea, select {
      width: 100%; padding: 10px 12px; border-radius: 9px; border: 1px solid #334155;
      background: #090f1d; color: var(--ink); font-size: 14px; font-family: inherit;
    }
    pre {
      background: #050811; border: 1px solid #1e293b; border-radius: 10px; padding: 14px;
      overflow-x: auto; font-size: 12.5px; color: #e2e8f0;
    }
    .kpi-row { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; margin: 14px 0; }
    .kpi { background: #090f1d; border: 1px solid var(--border); border-radius: 10px; padding: 12px; }
    .kpi .val { font-size: 22px; font-weight: 800; }
    .kpi .lbl { font-size: 12px; color: var(--muted); }
    .tag { display: inline-block; padding: 2px 8px; border-radius: 6px; font-size: 12px; font-weight: 700; }
    .tag.pass { background: rgba(16,185,129,0.16); color: #34d399; }
    .tag.warn { background: rgba(245,158,11,0.16); color: #fbbf24; }
    .tag.fail { background: rgba(239,68,68,0.16); color: #f87171; }
    footer { margin-top: 38px; padding-top: 18px; border-top: 1px solid var(--border); font-size: 13px; color: var(--muted); display: flex; flex-wrap: wrap; justify-content: space-between; gap: 10px; }
  </style>
</head>
<body>
  <div class="wrap">
    <header class="nav">
      <a class="brand" href="/">MailPulse x402</a>
      <nav class="navlinks">
        <a href="/#scanner">Live Auditor</a>
        <a href="/extension.zip">Chrome Extension (Free)</a>
        <a href="/guides/spf-10-dns-lookup-limit-fix">Deliverability Guides</a>
        <a href="/#checkout">$19 Ops Kit</a>
        <a href="${HUB_URL}">$59 All-14-Kit Bundle</a>
        <a href="/openapi.json">OpenAPI</a>
      </nav>
    </header>
    ${body}
    <footer>
      <span>${esc(SERVICE_NAME)} · Deterministic Recursive SPF + 16-Selector DKIM + DMARC Preflight</span>
      <span><a href="${PAYMENT_PORTAL}">Payment Portal</a> · <a href="${REPO_URL}">GitHub</a> · <a href="${HUB_URL}">Sovereign AI Hub</a> · <a href="https://glama.ai/mcp/connectors/io.github.gewenbo01-debug/mailpulse-x402" target="_blank" rel="noopener">Glama MCP Connector</a></span>
    </footer>
  </div>
</body>
</html>`;
}

export function renderHomePage(kitManifest) {
  const chainsOptions = Object.values(EVM_PAYMENT_CHAINS)
    .map((c) => `<option value="${esc(c.id)}">${esc(c.name)} (${Object.keys(c.tokens).join("/")})</option>`)
    .join("");

  const guideLinks = GUIDE_SLUGS.map(
    (g) => `<li><a href="/guides/${esc(g.slug)}">${esc(g.title)}</a></li>`
  ).join("");

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: SERVICE_NAME,
    applicationCategory: "DeveloperApplication",
    operatingSystem: "Web, Node.js, Chrome Extension",
    url: CANONICAL_URL,
    description:
      "Recursive RFC 7208 SPF 10-DNS-lookup counter, 16-selector DKIM prober, 2026 Gmail/Yahoo DMARC auditor, cold-email spam linter, MV3 Chrome Extension & x402 API.",
    offers: {
      "@type": "Offer",
      price: String(PRICING.kitUsd),
      priceCurrency: "USD",
    },
    author: { "@type": "Person", name: "Gewenbo", url: "https://psyverse.fun/" },
  };

  const body = `
    <section class="hero">
      <span class="pill">EMAIL DELIVERABILITY · CHROME EXTENSION · X402 + MCP</span>
      <h1>Stop Losing $3,200+/mo to Hidden SPF 10-Lookup &amp; DMARC Spam Traps</h1>
      <p class="lead">
        Exceeding RFC 7208's 10-DNS-lookup cap or missing DMARC silently dumps 40–70% of SaaS &amp; cold outreach into spam ($3,200+/mo cost). After 48 hours auditing 210+ sending domains, static TXT tools miss nested includes, so MailPulse walks the recursive SPF tree, probes 16 DKIM selectors, and lints copy in 2s—plus ships a free MV3 Chrome Extension &amp; $19 Ops Kit.
      </p>
      <div class="cta-row">
        <a class="btn primary" href="#scanner">Run Free Domain + Copy Preflight</a>
        <a class="btn green" href="/extension.zip">Download Free Chrome Extension (.zip)</a>
        <a class="btn" href="#checkout">Get $19 Deliverability Ops Kit (${kitManifest.totalFiles} Files)</a>
        <a class="btn" href="${HUB_URL}">Save $277: $59 All-14-Kit Bundle</a>
      </div>
    </section>

    <section id="scanner" class="card" style="margin-bottom:24px;">
      <h2>Live Recursive SPF, 16-DKIM &amp; Cold-Email Copy Preflight</h2>
      <div class="grid" style="margin-bottom:10px;">
        <div>
          <label for="domainInput">Sending Domain or Email</label>
          <input id="domainInput" value="resend.com" placeholder="yourdomain.com" />
          <label for="subjInput">Optional Email Subject Line (Spam Linter)</label>
          <input id="subjInput" placeholder="Quick question about your Q1 outreach stack" />
        </div>
        <div>
          <label for="bodyInput">Optional Email Body Copy</label>
          <textarea id="bodyInput" rows="4" placeholder="Paste cold outreach or transactional copy to check spam triggers, link density &amp; opt-out cues..."></textarea>
        </div>
      </div>
      <div class="cta-row">
        <button class="btn primary" id="runBtn" type="button">Audit Domain &amp; Copy Free</button>
        <button class="btn" id="sampleTrapBtn" type="button">Test 14-Lookup SPF PermError Trap</button>
      </div>
      <div id="scanOut" style="margin-top:16px;"></div>
    </section>

    <section class="grid">
      <div class="card">
        <h3>Free MV3 Chrome Extension</h3>
        <p>Load <code>mailpulse-chrome-extension-v1.0.zip</code> in <code>chrome://extensions</code> (Developer Mode) to check SPF lookup count, DKIM, DMARC &amp; MX for any website in 1 click.</p>
        <a class="btn green" href="/extension.zip">Download Extension ZIP (Free)</a>
      </div>
      <div class="card">
        <h3>Agent x402 API &amp; Remote MCP</h3>
        <p>Outreach agents (n8n, OpenClaw, Claude, Cursor) can verify domains pre-send via Streamable HTTP <code>/mcp</code>, <code>npx -y github:gewenbo01-debug/mailpulse-x402 --stdio</code>, or <code>$${PRICING.deliverabilityAuditUsd}</code> Base USDC at <code>/api/deliverability-audit</code>.</p>
        <pre>curl -i "${CANONICAL_URL}/api/deliverability-audit?domain=resend.com"</pre>
      </div>
      <div class="card">
        <h3>Deliverability Guides (2026)</h3>
        <ul style="padding-left:18px; margin:8px 0 0;">${guideLinks}</ul>
      </div>
    </section>

    <section id="checkout" class="card">
      <h2>Unlock the $${PRICING.kitUsd} MailPulse Deliverability &amp; Outreach Ops Kit (${kitManifest.totalFiles} Production Files)</h2>
      <p>Includes Recursive SPF CIDR Flattener, DMARC RUA XML Parser, Resend/Postmark/SES Bounce Suppressor Webhook, GitHub Actions CI Gate, Cold-Email Copy Linter, Unpacked Chrome Extension Source &amp; Cloudflare Terraform DNS module.</p>
      <div class="grid">
        <div>
          <h3>Option A: Instant 5-Chain USDC / USDT Checkout ($${PRICING.kitUsd} USD, 0% Fee)</h3>
          <p style="font-size:13px;color:var(--muted);">Send <strong>$${PRICING.kitUsd} USDC or USDT</strong> to <code>${PAY_TO_ADDRESS}</code> (<code>gewenbo.eth</code>) on Base, Arbitrum, Polygon, Ethereum, or Optimism, then paste your txHash below for instant ZIP unlock.</p>
          <label for="chainSel">Network</label>
          <select id="chainSel">${chainsOptions}</select>
          <label for="txInput">Transaction Hash (0x...)</label>
          <input id="txInput" placeholder="0x..." />
          <div class="cta-row">
            <button class="btn primary" id="verifyTxBtn" type="button">Verify On-Chain &amp; Download ZIP</button>
          </div>
          <div id="txOut" style="margin-top:10px;font-size:13px;"></div>
        </div>
        <div>
          <h3>Option B: PayPal, WeChat Pay, Alipay or All-14-Kit Bundle</h3>
          <p style="font-size:13px;color:var(--muted);">Prefer fiat or want all 14 developer/growth kits ($336 value) for $59?</p>
          <div class="cta-row">
            <a class="btn" href="${PAYPAL_URL}" target="_blank" rel="noopener">Pay $${PRICING.kitUsd} via PayPal</a>
            <a class="btn" href="${PAYMENT_PORTAL}" target="_blank" rel="noopener">WeChat / Alipay Portal</a>
            <a class="btn green" href="${HUB_URL}" target="_blank" rel="noopener">Upgrade: All-14-Kit Bundle ($59, Save $277)</a>
          </div>
          <pre style="margin-top:12px;">Kit Files (${kitManifest.totalFiles} files · ${kitManifest.totalLines} lines):
${kitManifest.files.map((f) => `- ${f.path} (${f.lines} lines)`).join("\n")}</pre>
        </div>
      </div>
    </section>

    <script>
      async function runAudit(sampleMode) {
        const domain = document.getElementById("domainInput").value.trim() || "resend.com";
        const subject = document.getElementById("subjInput").value.trim();
        const body = document.getElementById("bodyInput").value.trim();
        const out = document.getElementById("scanOut");
        out.innerHTML = "<p>Probing recursive SPF tree, 16 DKIM selectors, DMARC &amp; MX...</p>";
        const qs = new URLSearchParams({ domain: sampleMode ? "bloat-trap.example" : domain });
        if (subject) qs.set("subject", subject);
        if (body) qs.set("body", body);
        if (sampleMode) qs.set("sample", "true");
        const res = await fetch("/api/scan?" + qs.toString());
        const d = await res.json();
        if (!res.ok || d.error) {
          out.innerHTML = '<div class="tag fail">' + (d.error || "Error") + "</div>";
          return;
        }
        const spfTag = d.spf.status === "PASS" ? "pass" : d.spf.status === "FRAGILE_NEAR_LIMIT" ? "warn" : "fail";
        const dmarcTag = d.dmarc.gmail2026Compliant ? "pass" : "fail";
        out.innerHTML = \`
          <div class="kpi-row">
            <div class="kpi"><div class="val">\${d.grade} (\${d.score}/100)</div><div class="lbl">\${d.domain} · \${d.verdict}</div></div>
            <div class="kpi"><div class="val">\${d.spf.lookupCount}/10</div><div class="lbl">SPF DNS Lookups <span class="tag \${spfTag}">\${d.spf.status}</span></div></div>
            <div class="kpi"><div class="val">\${d.dkim.matchedCount}/\${d.dkim.probedCount}</div><div class="lbl">DKIM Selectors (\${d.mx.esp})</div></div>
            <div class="kpi"><div class="val">\${d.dmarc.policy}</div><div class="lbl">DMARC <span class="tag \${dmarcTag}">\${d.dmarc.gmail2026Compliant ? "2026 OK" : "FIX"}</span></div></div>
          </div>
          <p><a href="/report?domain=\${encodeURIComponent(d.domain)}">Shareable Report URL →</a> · <a href="/badge.svg?domain=\${encodeURIComponent(d.domain)}" target="_blank">Embed SVG Badge →</a></p>
          <pre>\${JSON.stringify({ fixes: d.fixes, dkimSelectors: d.dkim.selectors, copyLint: d.copyLint }, null, 2)}</pre>
        \`;
      }
      document.getElementById("runBtn").addEventListener("click", () => runAudit(false));
      document.getElementById("sampleTrapBtn").addEventListener("click", () => runAudit(true));
      document.getElementById("verifyTxBtn").addEventListener("click", async () => {
        const chain = document.getElementById("chainSel").value;
        const txHash = document.getElementById("txInput").value.trim();
        const txOut = document.getElementById("txOut");
        txOut.textContent = "Verifying on-chain receipt...";
        const res = await fetch("/api/verify-tx", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chain, txHash }),
        });
        const data = await res.json();
        if (data.verified) {
          txOut.innerHTML = '<span class="tag pass">VERIFIED ($' + data.amountUsd + ')</span> <a href="' + data.downloadUrl + '">Download Ops Kit ZIP →</a>';
        } else {
          txOut.innerHTML = '<span class="tag fail">' + (data.error || "Verification failed") + '</span>';
        }
      });
    </script>
  `;

  return layoutHtml({
    title: "MailPulse x402 | Email Deliverability, SPF 10-Lookup & DKIM Preflight",
    description:
      "Audit recursive RFC 7208 SPF 10-DNS-lookup traps, 16 ESP DKIM selectors, 2026 Gmail/Yahoo DMARC rules & outreach copy spam triggers. Includes free MV3 Chrome Extension & x402/MCP API.",
    canonicalPath: "/",
    jsonLd,
    body,
  });
}

export function renderGuidePage(guide) {
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: guide.faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
  const body = `
    <article class="hero">
      <span class="pill">DELIVERABILITY GUIDE · 2026</span>
      <h1>${esc(guide.h1)}</h1>
      <p class="lead">${esc(guide.summary)}</p>
      <div class="cta-row">
        <a class="btn primary" href="/#scanner">Run Live Domain Audit Free</a>
        <a class="btn green" href="/extension.zip">Download Chrome Extension</a>
        <a class="btn" href="/#checkout">Get $19 Deliverability Ops Kit</a>
      </div>
    </article>
    <section class="grid">
      ${guide.faqs
        .map(
          (f) => `<div class="card"><h3>${esc(f.q)}</h3><p>${esc(f.a)}</p></div>`
        )
        .join("")}
    </section>
  `;
  return layoutHtml({
    title: `${guide.title} | MailPulse x402`,
    description: guide.summary,
    canonicalPath: `/guides/${guide.slug}`,
    jsonLd: faqSchema,
    body,
  });
}

export function renderReportPage(report) {
  const badgeUrl = `${CANONICAL_URL}/badge.svg?domain=${encodeURIComponent(report.domain)}`;
  const reportUrl = `${CANONICAL_URL}/report?domain=${encodeURIComponent(report.domain)}`;
  const body = `
    <section class="hero">
      <span class="pill">SHAREABLE DELIVERABILITY REPORT</span>
      <h1>${esc(report.domain)} — Grade ${esc(report.grade)} (${report.score}/100)</h1>
      <p class="lead">Verdict: <strong>${esc(report.verdict)}</strong> · MX ESP: <strong>${esc(report.mx?.esp)}</strong> · SPF Lookups: <strong>${report.spf?.lookupCount}/10</strong> (${esc(report.spf?.status)}) · DKIM Matched: <strong>${report.dkim?.matchedCount}</strong> · DMARC: <strong>${esc(report.dmarc?.policy)}</strong></p>
      <img src="/badge.svg?domain=${encodeURIComponent(report.domain)}" alt="MailPulse Badge" style="margin:8px 0 14px;" />
      <pre>[![MailPulse Deliverability](${badgeUrl})](${reportUrl})</pre>
      <div class="cta-row">
        <a class="btn primary" href="/#scanner">Audit Another Domain</a>
        <a class="btn green" href="/#checkout">Fix SPF &amp; DMARC with $19 Ops Kit</a>
      </div>
    </section>
    <section class="card">
      <h2>Full Diagnostic Payload &amp; DNS Fix Snippets</h2>
      <pre>${esc(JSON.stringify(report, null, 2))}</pre>
    </section>
  `;
  return layoutHtml({
    title: `${report.domain} Email Deliverability Report (${report.grade} ${report.score}/100) | MailPulse`,
    description: `Live SPF (${report.spf?.lookupCount}/10 lookups), DKIM (${report.dkim?.matchedCount} selectors), and DMARC (${report.dmarc?.policy}) audit for ${report.domain}.`,
    canonicalPath: `/report?domain=${encodeURIComponent(report.domain)}`,
    body,
  });
}

export function renderBadgeSvg(report) {
  const label = "MailPulse";
  const right = `${report.grade} ${report.score}/100 · SPF ${report.spf?.lookupCount ?? 0}/10`;
  const color = report.score >= 80 ? "#10b981" : report.score >= 55 ? "#f59e0b" : "#ef4444";
  const leftW = 74;
  const rightW = Math.max(118, right.length * 7 + 16);
  const totalW = leftW + rightW;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="20" role="img" aria-label="${esc(label)}: ${esc(right)}">
  <rect width="${leftW}" height="20" rx="3" fill="#0f172a"/>
  <rect x="${leftW}" width="${rightW}" height="20" rx="3" fill="${color}"/>
  <text x="${leftW / 2}" y="14" fill="#f8fafc" font-family="Verdana,sans-serif" font-size="11" text-anchor="middle">${esc(label)}</text>
  <text x="${leftW + rightW / 2}" y="14" fill="#052e16" font-family="Verdana,sans-serif" font-size="11" font-weight="bold" text-anchor="middle">${esc(right)}</text>
</svg>`;
}
