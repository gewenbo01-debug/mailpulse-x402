/**
 * Production Deliverables for:
 * 1) Free MV3 Chrome Extension (`mailpulse-chrome-extension-v1.0.zip`)
 * 2) $19 MailPulse Deliverability & Outreach Ops Kit (`mailpulse-deliverability-kit-v1.0.zip`)
 */

export function buildChromeExtensionFiles() {
  return [
    {
      name: "manifest.json",
      content: JSON.stringify(
        {
          manifest_version: 3,
          name: "MailPulse Domain Preflight",
          version: "1.0.0",
          description:
            "1-click email deliverability check for the active tab: recursive SPF 10-lookup count, 16-selector DKIM, DMARC & MX via MailPulse.",
          permissions: ["activeTab"],
          host_permissions: ["https://mailpulse.psyverse.fun/*"],
          action: {
            default_popup: "popup.html",
            default_title: "MailPulse Preflight",
          },
        },
        null,
        2
      ),
    },
    {
      name: "popup.html",
      content: `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>MailPulse Preflight</title>
  <style>
    body { font-family: ui-sans-serif, system-ui, sans-serif; width: 340px; margin: 0; padding: 14px; background: #0f172a; color: #f8fafc; }
    h1 { font-size: 15px; margin: 0 0 8px; display: flex; justify-content: space-between; align-items: center; }
    .badge { background: #10b981; color: #052e16; font-weight: 700; padding: 2px 8px; border-radius: 999px; font-size: 12px; }
    .row { display: flex; gap: 6px; margin-bottom: 10px; }
    input { flex: 1; padding: 7px 9px; border-radius: 6px; border: 1px solid #334155; background: #1e293b; color: #fff; font-size: 12px; }
    button { padding: 7px 12px; border-radius: 6px; border: none; background: #38bdf8; color: #0f172a; font-weight: 700; cursor: pointer; font-size: 12px; }
    .card { background: #1e293b; border: 1px solid #334155; border-radius: 8px; padding: 10px; font-size: 12px; line-height: 1.45; }
    .muted { color: #94a3b8; font-size: 11px; margin-top: 8px; }
    a { color: #38bdf8; text-decoration: none; }
  </style>
</head>
<body>
  <h1><span>MailPulse Preflight</span><span id="grade" class="badge">--</span></h1>
  <div class="row">
    <input id="domain" placeholder="example.com" />
    <button id="scanBtn">Scan</button>
  </div>
  <div id="out" class="card">Detecting active tab domain...</div>
  <div class="muted">Full CLI, SPF Flattener &amp; CI Gate: <a href="https://mailpulse.psyverse.fun/#checkout" target="_blank">mailpulse.psyverse.fun</a></div>
  <script src="popup.js"></script>
</body>
</html>
`,
    },
    {
      name: "popup.js",
      content: `const domainInput = document.getElementById("domain");
const out = document.getElementById("out");
const gradeEl = document.getElementById("grade");

async function runScan(domain) {
  out.textContent = "Probing SPF recursion, 16 DKIM selectors & DMARC...";
  try {
    const res = await fetch("https://mailpulse.psyverse.fun/api/scan?domain=" + encodeURIComponent(domain));
    const data = await res.json();
    if (!res.ok || data.error) {
      gradeEl.textContent = "ERR";
      out.textContent = data.error || "Scan failed";
      return;
    }
    gradeEl.textContent = data.grade + " " + data.score + "/100";
    out.innerHTML = [
      "<strong>" + data.domain + "</strong> (" + data.verdict + ")<br/>",
      "• MX ESP: " + (data.mx?.esp || "None") + "<br/>",
      "• SPF Lookups: <strong>" + data.spf.lookupCount + "/10</strong> (" + data.spf.status + ")<br/>",
      "• DKIM Selectors: " + data.dkim.matchedCount + " matched<br/>",
      "• DMARC Policy: " + data.dmarc.policy + " (Gmail 2026: " + (data.dmarc.gmail2026Compliant ? "PASS" : "FAIL") + ")<br/>",
      '<a href="https://mailpulse.psyverse.fun/report?domain=' + encodeURIComponent(data.domain) + '" target="_blank">Open Full DNS Fix Report →</a>'
    ].join("");
  } catch (e) {
    out.textContent = "Network error: " + e.message;
  }
}

chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
  try {
    const u = new URL(tabs?.[0]?.url || "");
    if (u.hostname && !u.hostname.includes("localhost")) {
      domainInput.value = u.hostname.replace(/^www\\./, "");
      runScan(domainInput.value);
    } else {
      out.textContent = "Enter any sending domain above to run preflight.";
    }
  } catch {
    out.textContent = "Enter any sending domain above to run preflight.";
  }
});

document.getElementById("scanBtn").addEventListener("click", () => {
  if (domainInput.value.trim()) runScan(domainInput.value.trim());
});
`,
    },
  ];
}

export function buildKitFiles() {
  const extFiles = buildChromeExtensionFiles().map((f) => ({
    name: `06-chrome-extension/${f.name}`,
    content: f.content,
  }));

  return [
    {
      name: "01-recursive-spf-flattener.mjs",
      content: `#!/usr/bin/env node
/**
 * Recursive SPF Flattener (RFC 7208 <= 10 DNS lookup budget)
 * Usage: node 01-recursive-spf-flattener.mjs example.com
 */
import dns from "node:dns/promises";

const domain = process.argv[2];
if (!domain) { console.error("Usage: node 01-recursive-spf-flattener.mjs <domain>"); process.exit(1); }

const seen = new Set();
const cidrs = new Set();

async function expand(host, depth = 0) {
  if (seen.has(host) || depth > 5) return;
  seen.add(host);
  const txts = (await dns.resolveTxt(host).catch(() => [])).map((c) => c.join(""));
  const spf = txts.find((t) => /^v=spf1\\b/i.test(t));
  if (!spf) return;
  for (const tok of spf.split(/\\s+/).slice(1)) {
    if (tok.startsWith("ip4:") || tok.startsWith("ip6:")) cidrs.add(tok);
    else if (tok.startsWith("include:")) await expand(tok.slice(8), depth + 1);
    else if (tok.startsWith("redirect=")) await expand(tok.slice(9), depth + 1);
  }
}

await expand(domain);
const flattened = \`v=spf1 \${[...cidrs].join(" ")} -all\`;
console.log(JSON.stringify({ domain, lookupCost: 0, cidrCount: cidrs.size, flattenedRecord: flattened }, null, 2));
`,
    },
    {
      name: "02-dmarc-rua-xml-parser.mjs",
      content: `#!/usr/bin/env node
/**
 * Zero-dep DMARC Aggregate RUA XML Parser
 * Usage: node 02-dmarc-rua-xml-parser.mjs report.xml
 */
import fs from "node:fs";

const file = process.argv[2];
if (!file) { console.error("Usage: node 02-dmarc-rua-xml-parser.mjs <report.xml>"); process.exit(1); }
const xml = fs.readFileSync(file, "utf8");
const records = [...xml.matchAll(/<record>([\\s\\S]*?)<\\/record>/g)].map((m) => {
  const b = m[1];
  const pick = (tag) => (b.match(new RegExp(\`<\${tag}>([^<]+)</\${tag}>\`)) || [])[1] || "";
  return { sourceIp: pick("source_ip"), count: Number(pick("count") || 0), dkim: pick("dkim"), spf: pick("spf"), disposition: pick("disposition") };
});
const total = records.reduce((s, r) => s + r.count, 0);
const failing = records.filter((r) => r.dkim !== "pass" && r.spf !== "pass");
console.log(JSON.stringify({ totalMessages: total, uniqueSources: records.length, failingSources: failing }, null, 2));
`,
    },
    {
      name: "03-bounce-suppression-webhook.mjs",
      content: `/**
 * Resend / Postmark / SES Bounce & Spam-Complaint Auto-Suppressor
 * Keeps complaint rate < 0.1% for Gmail/Yahoo 2026 compliance.
 */
import crypto from "node:crypto";

const suppressed = new Set();

export function verifyHmacSignature(payloadRaw, headerSig, secret) {
  const expected = crypto.createHmac("sha256", secret).update(payloadRaw).digest("hex");
  return headerSig && crypto.timingSafeEqual(Buffer.from(headerSig), Buffer.from(expected));
}

export function handleBounceWebhook(event) {
  const type = String(event?.type || event?.RecordType || "").toLowerCase();
  const email = String(event?.data?.to?.[0] || event?.Email || "").trim().toLowerCase();
  if (!email) return { action: "ignored" };
  if (type.includes("bounce") || type.includes("complaint") || type.includes("spam")) {
    suppressed.add(email);
    return { action: "suppressed", email, totalSuppressed: suppressed.size };
  }
  return { action: "ok", email };
}
`,
    },
    {
      name: "04-deliverability-preflight-gate.yml",
      content: `name: MailPulse Deliverability Gate
on: [pull_request]
jobs:
  mailpulse-check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Audit Sending Domain DNS via MailPulse
        run: |
          STATUS=$(curl -s "https://mailpulse.psyverse.fun/api/scan?domain=\${{ vars.SENDING_DOMAIN || 'resend.com' }}")
          echo "$STATUS" | jq '{domain, score, grade, spf_lookups: .spf.lookupCount, dmarc: .dmarc.policy}'
          SCORE=$(echo "$STATUS" | jq '.score')
          test "$SCORE" -ge 80
`,
    },
    {
      name: "05-cold-email-copy-linter.mjs",
      content: `#!/usr/bin/env node
/**
 * Pre-send Cold Email Spam Linter (CLI & CI)
 * Usage: node 05-cold-email-copy-linter.mjs "Subject" "Body text"
 */
const subject = process.argv[2] || "";
const body = process.argv[3] || "";
const banned = ["100% free", "act now", "guaranteed", "risk-free", "make money fast", "urgent response"];
const text = \`\${subject}\\n\${body}\`.toLowerCase();
const hits = banned.filter((w) => text.includes(w));
const links = (text.match(/https?:\\/\\/\\S+/g) || []).length;
const ok = hits.length === 0 && links <= 1 && !/bit\\.ly|tinyurl\\.com/.test(text);
console.log(JSON.stringify({ ok, spamHits: hits, links, recommendation: ok ? "READY_TO_SEND" : "REWRITE_BEFORE_SEND" }, null, 2));
if (!ok) process.exit(1);
`,
    },
    ...extFiles,
    {
      name: "07-dns-terraform-cloudflare.tf",
      content: `# Cloudflare Terraform DNS module for 2026 Deliverability (SPF + DMARC + TLS-RPT)
variable "zone_id" { type = string }
variable "domain" { type = string }
variable "spf_value" { default = "v=spf1 include:_spf.google.com ~all" }

resource "cloudflare_record" "spf" {
  zone_id = var.zone_id
  name    = "@"
  type    = "TXT"
  content = var.spf_value
}

resource "cloudflare_record" "dmarc" {
  zone_id = var.zone_id
  name    = "_dmarc"
  type    = "TXT"
  content = "v=DMARC1; p=quarantine; pct=100; rua=mailto:dmarc@\${var.domain}"
}

resource "cloudflare_record" "tlsrpt" {
  zone_id = var.zone_id
  name    = "_smtp._tls"
  type    = "TXT"
  content = "v=TLSRPTv1; rua=mailto:tlsrpt@\${var.domain}"
}
`,
    },
    {
      name: "README.md",
      content: `# MailPulse Deliverability & Outreach Ops Kit v1.0

1. Run \`node 01-recursive-spf-flattener.mjs yourdomain.com\` to eliminate RFC 7208 >10-lookup PermErrors.
2. Parse DMARC RUA XML reports with \`node 02-dmarc-rua-xml-parser.mjs report.xml\`.
3. Load \`06-chrome-extension/\` in \`chrome://extensions\` (Developer Mode -> Load unpacked) for 1-click tab preflight.
4. Wire \`04-deliverability-preflight-gate.yml\` into \`.github/workflows/\`.

Support & Docs: https://mailpulse.psyverse.fun
`,
    },
  ];
}
