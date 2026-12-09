/**
 * Deterministic Email Deliverability Engine:
 * - Zero-SSRF domain validation (rejects IPs, localhost, .local, .internal)
 * - Recursive RFC 7208 SPF parser & 10-DNS-lookup limit counter
 * - 16-selector concurrent DKIM prober
 * - DMARC, MX (ESP fingerprinting), MTA-STS, TLS-RPT, BIMI inspection
 * - Cold-email / transactional copy spam-trigger linter
 */

import dns from "node:dns/promises";

export const DKIM_SELECTORS = [
  { selector: "google", provider: "Google Workspace" },
  { selector: "selector1", provider: "Microsoft 365" },
  { selector: "selector2", provider: "Microsoft 365" },
  { selector: "resend", provider: "Resend" },
  { selector: "pm", provider: "Postmark" },
  { selector: "s1", provider: "SendGrid" },
  { selector: "s2", provider: "SendGrid" },
  { selector: "k1", provider: "Mailchimp" },
  { selector: "k2", provider: "Mailchimp" },
  { selector: "amazonses", provider: "Amazon SES" },
  { selector: "mg", provider: "Mailgun" },
  { selector: "mandrill", provider: "Mandrill" },
  { selector: "sig1", provider: "iCloud / Custom" },
  { selector: "dkim", provider: "Generic / Self-Hosted" },
  { selector: "mail", provider: "Generic / cPanel" },
  { selector: "default", provider: "Default Selector" },
];

const SPAM_PHRASES = [
  "100% free",
  "act now",
  "guaranteed",
  "risk-free",
  "no obligation",
  "winner",
  "limited time",
  "click below",
  "earn extra cash",
  "make money fast",
  "urgent response",
  "double your",
  "instant approval",
  "wire transfer",
  "dear friend",
  "congratulations",
  "buy direct",
  "lowest price",
];

const URL_SHORTENERS = /\b(?:bit\.ly|tinyurl\.com|t\.co|goo\.gl|ow\.ly|rb\.gy|cutt\.ly|is\.gd)\b/i;

export function normalizeDomain(raw) {
  let s = String(raw || "").trim().toLowerCase();
  if (!s) return "";
  if (s.includes("@") && !s.includes("://")) {
    s = s.split("@").pop() || "";
  }
  if (s.startsWith("http://") || s.startsWith("https://")) {
    try {
      s = new URL(s).hostname.toLowerCase();
    } catch {
      return "";
    }
  }
  s = s.split("/")[0].split(":")[0].replace(/\.+$/, "");
  return s;
}

export function isSafePublicDomain(raw) {
  const host = normalizeDomain(raw);
  if (!host || host.length > 253) return { ok: false, domain: "", reason: "Empty or oversized domain." };
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host) || host.includes(":") || host.startsWith("[")) {
    return { ok: false, domain: "", reason: "IP literals are not allowed." };
  }
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".arpa") ||
    host.endsWith(".lan") ||
    host.endsWith(".home") ||
    !host.includes(".")
  ) {
    return { ok: false, domain: "", reason: "Private, internal, or single-label hostnames are blocked." };
  }
  const labels = host.split(".");
  for (const lbl of labels) {
    if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(lbl)) {
      return { ok: false, domain: "", reason: `Invalid DNS label '${lbl}'.` };
    }
  }
  const tld = labels[labels.length - 1];
  if (!/^[a-z]{2,24}$/.test(tld)) {
    return { ok: false, domain: "", reason: "Invalid top-level domain." };
  }
  return { ok: true, domain: host };
}

async function fetchDohJson(name, type, fetchImpl = fetch) {
  const url = `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(name)}&type=${encodeURIComponent(type)}`;
  const res = await fetchImpl(url, {
    headers: { Accept: "application/dns-json" },
    signal: AbortSignal.timeout(4500),
  });
  if (!res.ok) return [];
  const data = await res.json();
  return Array.isArray(data?.Answer) ? data.Answer : [];
}

export function createDnsResolver(fetchImpl = fetch) {
  return {
    async resolveTxt(name) {
      try {
        const records = await dns.resolveTxt(name);
        if (Array.isArray(records) && records.length) {
          return records.map((chunks) => (Array.isArray(chunks) ? chunks.join("") : String(chunks)));
        }
      } catch {
        // Fallback to Cloudflare DoH
      }
      try {
        const answers = await fetchDohJson(name, "TXT", fetchImpl);
        return answers
          .filter((a) => a.type === 16 && a.data)
          .map((a) => String(a.data).replace(/^"|"$/g, "").replace(/"\s*"/g, ""));
      } catch {
        return [];
      }
    },
    async resolveMx(name) {
      try {
        const mx = await dns.resolveMx(name);
        if (Array.isArray(mx) && mx.length) {
          return mx.map((m) => ({ priority: m.priority, exchange: String(m.exchange).toLowerCase().replace(/\.$/, "") }));
        }
      } catch {
        // Fallback to Cloudflare DoH
      }
      try {
        const answers = await fetchDohJson(name, "MX", fetchImpl);
        return answers
          .filter((a) => a.type === 15 && a.data)
          .map((a) => {
            const parts = String(a.data).trim().split(/\s+/);
            return {
              priority: Number(parts[0] || 10),
              exchange: String(parts[1] || "").toLowerCase().replace(/\.$/, ""),
            };
          });
      } catch {
        return [];
      }
    },
    async resolveCnameOrTxt(name) {
      const txts = await this.resolveTxt(name);
      if (txts.length) return { found: true, kind: "TXT", value: txts[0] };
      try {
        const cnames = await dns.resolveCname(name);
        if (Array.isArray(cnames) && cnames.length) {
          return { found: true, kind: "CNAME", value: String(cnames[0]).toLowerCase().replace(/\.$/, "") };
        }
      } catch {
        // Fallback to DoH CNAME
      }
      try {
        const answers = await fetchDohJson(name, "CNAME", fetchImpl);
        const cname = answers.find((a) => a.type === 5 && a.data);
        if (cname) return { found: true, kind: "CNAME", value: String(cname.data).toLowerCase().replace(/\.$/, "") };
      } catch {
        // ignore
      }
      return { found: false, kind: null, value: "" };
    },
  };
}

function detectEspFromMx(mxList) {
  const joined = mxList.map((m) => m.exchange).join(" ");
  if (/google\.com|googlemail\.com/.test(joined)) return "Google Workspace";
  if (/outlook\.com|protection\.outlook/.test(joined)) return "Microsoft 365";
  if (/protonmail\.ch|proton\.me/.test(joined)) return "Proton Mail";
  if (/zoho\.com|zoho\.eu/.test(joined)) return "Zoho Mail";
  if (/fastmail\.com|messagingengine\.com/.test(joined)) return "Fastmail";
  if (/improvmx\.com/.test(joined)) return "ImprovMX";
  if (/mx\.cloudflare\.net/.test(joined)) return "Cloudflare Email Routing";
  if (/amazonses\.com/.test(joined)) return "Amazon SES";
  if (/mailgun\.org/.test(joined)) return "Mailgun";
  if (/postmarkapp\.com/.test(joined)) return "Postmark";
  return mxList.length ? "Custom / Self-Hosted MX" : "None";
}

export async function resolveSpfTree(rootDomain, resolver, maxDepth = 5) {
  const visited = new Set();
  const tree = [];
  let lookupCount = 0;
  let rootRecord = "";
  let qualifier = "missing";
  let queryCapHit = false;

  async function walk(domain, depth) {
    if (visited.has(domain) || depth > maxDepth || tree.length >= 25) {
      if (tree.length >= 25) queryCapHit = true;
      return;
    }
    visited.add(domain);

    const txts = await resolver.resolveTxt(domain);
    const spf = txts.find((t) => /^v=spf1(?:\s|$)/i.test(t.trim()));
    if (!spf) {
      if (depth === 0) return;
      tree.push({ domain, depth, record: null, lookupsAdded: 0, note: "Missing SPF record on included target" });
      return;
    }

    if (depth === 0) {
      rootRecord = spf;
      if (/\s-all(?:\s|$)/i.test(spf)) qualifier = "-all (HardFail)";
      else if (/\s~all(?:\s|$)/i.test(spf)) qualifier = "~all (SoftFail)";
      else if (/\s\?all(?:\s|$)/i.test(spf)) qualifier = "?all (Neutral)";
      else if (/\s\+?all(?:\s|$)/i.test(spf)) qualifier = "+all (CRITICAL OPEN RELAY)";
      else qualifier = "missing all mechanism";
    }

    const tokens = spf.trim().split(/\s+/).slice(1);
    const childIncludes = [];
    let localLookups = 0;

    for (const rawTok of tokens) {
      const tok = rawTok.replace(/^[+\-~?]/, "");
      const lower = tok.toLowerCase();
      if (lower.startsWith("include:")) {
        localLookups += 1;
        lookupCount += 1;
        childIncludes.push(tok.slice("include:".length));
      } else if (lower.startsWith("redirect=")) {
        localLookups += 1;
        lookupCount += 1;
        childIncludes.push(tok.slice("redirect=".length));
      } else if (
        lower === "a" ||
        lower.startsWith("a:") ||
        lower.startsWith("a/") ||
        lower === "mx" ||
        lower.startsWith("mx:") ||
        lower.startsWith("mx/") ||
        lower === "ptr" ||
        lower.startsWith("ptr:") ||
        lower.startsWith("exists:")
      ) {
        localLookups += 1;
        lookupCount += 1;
      }
    }

    tree.push({ domain, depth, record: spf, lookupsAdded: localLookups });
    for (const child of childIncludes) {
      if (!isSafePublicDomain(child).ok) continue;
      await walk(child.toLowerCase(), depth + 1);
    }
  }

  await walk(rootDomain, 0);

  let status = "MISSING";
  if (rootRecord) {
    if (qualifier.includes("CRITICAL")) status = "CRITICAL_OPEN";
    else if (lookupCount > 10) status = "PERMERROR_OVER_10";
    else if (lookupCount >= 9) status = "FRAGILE_NEAR_LIMIT";
    else status = "PASS";
  }

  return {
    present: Boolean(rootRecord),
    record: rootRecord || null,
    qualifier,
    lookupCount,
    maxLookups: 10,
    remainingBudget: Math.max(0, 10 - lookupCount),
    status,
    queryCapHit,
    tree,
  };
}

export function lintEmailCopy({ subject = "", body = "" } = {}) {
  const subj = String(subject || "").trim();
  const text = String(body || "").trim();
  if (!subj && !text) {
    return {
      evaluated: false,
      score: 100,
      riskLevel: "NOT_PROVIDED",
      findings: [],
    };
  }

  const combined = `${subj}\n${text}`;
  const lower = combined.toLowerCase();
  const findings = [];
  let penalty = 0;

  const matchedSpam = SPAM_PHRASES.filter((p) => lower.includes(p));
  if (matchedSpam.length) {
    penalty += Math.min(35, matchedSpam.length * 10);
    findings.push({
      severity: "HIGH",
      code: "SPAM_TRIGGER_PHRASES",
      detail: `Matched ${matchedSpam.length} spam-filter trigger phrase(s): ${matchedSpam.join(", ")}.`,
    });
  }

  const shorteners = combined.match(URL_SHORTENERS);
  if (shorteners) {
    penalty += 25;
    findings.push({
      severity: "HIGH",
      code: "URL_SHORTENER_USED",
      detail: `Public URL shortener '${shorteners[0]}' triggers phishing heuristics; use your verified custom domain.`,
    });
  }

  const links = combined.match(/https?:\/\/[^\s)>"]+/gi) || [];
  if (links.length > 2) {
    penalty += 15;
    findings.push({
      severity: "MEDIUM",
      code: "HIGH_LINK_DENSITY",
      detail: `${links.length} links detected in body. Keep cold outreach to <= 1 clean domain link.`,
    });
  }

  const letters = subj.replace(/[^a-zA-Z]/g, "");
  const upper = letters.replace(/[^A-Z]/g, "");
  if (letters.length >= 8 && upper.length / letters.length > 0.45) {
    penalty += 15;
    findings.push({
      severity: "MEDIUM",
      code: "ALL_CAPS_SUBJECT",
      detail: "Subject line has >45% uppercase letters; rewrite in sentence case.",
    });
  }

  if (/[!?]{2,}/.test(combined) || /\$\$\$/.test(combined)) {
    penalty += 12;
    findings.push({
      severity: "LOW",
      code: "PUNCTUATION_SPAM",
      detail: "Repeated exclamation/question marks or $$$ symbols reduce inbox placement.",
    });
  }

  const hasUnsub = /\b(unsubscribe|opt[- ]?out|stop receiving|no longer wish)\b/i.test(text);
  if (text.length > 80 && !hasUnsub) {
    penalty += 8;
    findings.push({
      severity: "LOW",
      code: "MISSING_OPT_OUT_CUE",
      detail: "Add a plain-text opt-out line or RFC 8058 List-Unsubscribe header for bulk outreach.",
    });
  }

  const score = Math.max(0, 100 - penalty);
  return {
    evaluated: true,
    score,
    riskLevel: score >= 85 ? "LOW" : score >= 60 ? "MODERATE" : "HIGH",
    linksDetected: links.length,
    spamPhrasesMatched: matchedSpam,
    findings,
  };
}

export const SAMPLE_REPORTS = {
  "resend.com": {
    domain: "resend.com",
    score: 94,
    grade: "A",
    verdict: "INBOX_READY",
    mx: { present: true, esp: "Google Workspace", records: [{ priority: 1, exchange: "aspmx.l.google.com" }] },
    spf: {
      present: true,
      record: "v=spf1 include:_spf.google.com include:amazonses.com ~all",
      qualifier: "~all (SoftFail)",
      lookupCount: 5,
      maxLookups: 10,
      remainingBudget: 5,
      status: "PASS",
      tree: [
        { domain: "resend.com", depth: 0, record: "v=spf1 include:_spf.google.com include:amazonses.com ~all", lookupsAdded: 2 },
        { domain: "_spf.google.com", depth: 1, record: "v=spf1 include:_netblocks.google.com ~all", lookupsAdded: 2 },
        { domain: "amazonses.com", depth: 1, record: "v=spf1 ip4:199.255.192.0/22 -all", lookupsAdded: 0 },
      ],
    },
    dkim: {
      probedCount: 16,
      matchedCount: 2,
      selectors: [
        { selector: "google", provider: "Google Workspace", kind: "TXT", present: true },
        { selector: "resend", provider: "Resend", kind: "TXT", present: true },
      ],
    },
    dmarc: { present: true, policy: "reject", pct: 100, ruaPresent: true, gmail2026Compliant: true, record: "v=DMARC1; p=reject; rua=mailto:dmarc@resend.com" },
    mtaSts: { present: true },
    tlsRpt: { present: true },
    bimi: { present: false },
  },
  "bloat-trap.example": {
    domain: "bloat-trap.example",
    score: 34,
    grade: "F",
    verdict: "HIGH_SPAM_RISK",
    mx: { present: true, esp: "Google Workspace", records: [{ priority: 1, exchange: "aspmx.l.google.com" }] },
    spf: {
      present: true,
      record: "v=spf1 include:_spf.google.com include:sendgrid.net include:servers.mcsv.net include:spf.protection.outlook.com include:mailgun.org ~all",
      qualifier: "~all (SoftFail)",
      lookupCount: 14,
      maxLookups: 10,
      remainingBudget: 0,
      status: "PERMERROR_OVER_10",
      tree: [
        { domain: "bloat-trap.example", depth: 0, record: "v=spf1 include:_spf.google.com ... ~all", lookupsAdded: 5 },
        { domain: "_spf.google.com", depth: 1, record: "v=spf1 include:_netblocks.google.com ~all", lookupsAdded: 3 },
        { domain: "spf.protection.outlook.com", depth: 1, record: "v=spf1 include:spfa.protection.outlook.com ~all", lookupsAdded: 6 },
      ],
    },
    dkim: { probedCount: 16, matchedCount: 0, selectors: [] },
    dmarc: { present: false, policy: "missing", pct: 0, ruaPresent: false, gmail2026Compliant: false, record: null },
    mtaSts: { present: false },
    tlsRpt: { present: false },
    bimi: { present: false },
  },
};

export async function auditDomainDeliverability(domainInput, opts = {}) {
  const { subject = "", body = "", sample = false, resolver: customResolver = null } = opts;
  const copyLint = lintEmailCopy({ subject, body });

  if (sample || String(domainInput || "").toLowerCase() === "bloat-trap.example") {
    const key = SAMPLE_REPORTS[String(domainInput || "").toLowerCase()] ? String(domainInput).toLowerCase() : "resend.com";
    const base = structuredClone(SAMPLE_REPORTS[key]);
    const fixes = buildDnsFixSnippets(base);
    return { mode: "sample", ...base, copyLint, fixes, scannedAt: new Date().toISOString() };
  }

  const check = isSafePublicDomain(domainInput);
  if (!check.ok) {
    return { error: check.reason, status: 400 };
  }
  const domain = check.domain;
  const resolver = customResolver || createDnsResolver(opts.fetchImpl || fetch);

  const [mxRecords, spf, dmarcTxts, mtaStsTxts, tlsRptTxts, bimiTxts, dkimResults] = await Promise.all([
    resolver.resolveMx(domain),
    resolveSpfTree(domain, resolver, 5),
    resolver.resolveTxt(`_dmarc.${domain}`),
    resolver.resolveTxt(`_mta-sts.${domain}`),
    resolver.resolveTxt(`_smtp._tls.${domain}`),
    resolver.resolveTxt(`default._bimi.${domain}`),
    Promise.all(
      DKIM_SELECTORS.map(async (item) => {
        const res = await resolver.resolveCnameOrTxt(`${item.selector}._domainkey.${domain}`);
        if (!res.found) return null;
        return {
          selector: item.selector,
          provider: item.provider,
          kind: res.kind,
          present: true,
          preview: res.value.slice(0, 88),
        };
      })
    ),
  ]);

  const dkimMatches = dkimResults.filter(Boolean);
  const dmarcRecord = dmarcTxts.find((t) => /^v=dmarc1/i.test(t.trim())) || null;
  const policyMatch = dmarcRecord?.match(/\bp=([a-z]+)/i);
  const pctMatch = dmarcRecord?.match(/\bpct=(\d+)/i);
  const policy = policyMatch ? policyMatch[1].toLowerCase() : "missing";
  const pct = pctMatch ? Number(pctMatch[1]) : dmarcRecord ? 100 : 0;
  const ruaPresent = Boolean(dmarcRecord && /\brua=mailto:/i.test(dmarcRecord));
  const gmail2026Compliant = Boolean(dmarcRecord && spf.present && dkimMatches.length > 0);

  const mx = {
    present: mxRecords.length > 0,
    esp: detectEspFromMx(mxRecords),
    records: mxRecords.sort((a, b) => a.priority - b.priority).slice(0, 6),
  };

  const dmarc = {
    present: Boolean(dmarcRecord),
    policy,
    pct,
    ruaPresent,
    gmail2026Compliant,
    record: dmarcRecord,
  };

  const mtaSts = { present: mtaStsTxts.some((t) => /v=STSv1/i.test(t)) };
  const tlsRpt = { present: tlsRptTxts.some((t) => /v=TLSRPTv1/i.test(t)) };
  const bimi = { present: bimiTxts.some((t) => /v=BIMI1/i.test(t)) };

  // Deterministic Deliverability Score (0-100)
  let score = 0;
  if (mx.present) score += 15;
  if (spf.present) {
    score += 15;
    if (spf.status === "PASS") score += 15;
    else if (spf.status === "FRAGILE_NEAR_LIMIT") score += 8;
    else if (spf.status === "PERMERROR_OVER_10") score -= 10;
    if (spf.qualifier.includes("-all")) score += 5;
  }
  if (dkimMatches.length > 0) score += 20;
  if (dmarc.present) {
    score += 10;
    if (policy === "reject") score += 10;
    else if (policy === "quarantine") score += 7;
    if (ruaPresent) score += 3;
  }
  if (mtaSts.present) score += 4;
  if (tlsRpt.present) score += 3;
  if (copyLint.evaluated && copyLint.score < 85) {
    score = Math.max(0, score - Math.round((100 - copyLint.score) * 0.25));
  }
  score = Math.max(0, Math.min(100, score));

  const grade = score >= 90 ? "A" : score >= 75 ? "B" : score >= 60 ? "C" : score >= 40 ? "D" : "F";
  const verdict = score >= 80 ? "INBOX_READY" : score >= 55 ? "NEEDS_HARDENING" : "HIGH_SPAM_RISK";

  const report = {
    mode: "live_dns",
    domain,
    score,
    grade,
    verdict,
    mx,
    spf,
    dkim: {
      probedCount: DKIM_SELECTORS.length,
      matchedCount: dkimMatches.length,
      selectors: dkimMatches,
    },
    dmarc,
    mtaSts,
    tlsRpt,
    bimi,
    copyLint,
    scannedAt: new Date().toISOString(),
  };

  report.fixes = buildDnsFixSnippets(report);
  return report;
}

export function buildDnsFixSnippets(report) {
  const issues = [];
  const dnsRecords = [];
  const domain = report.domain || "example.com";

  if (!report.spf?.present) {
    issues.push({
      severity: "CRITICAL",
      code: "MISSING_SPF",
      summary: "No SPF record found. Receivers cannot verify authorized sending IPs.",
    });
    dnsRecords.push({
      type: "TXT",
      host: "@",
      value: "v=spf1 include:_spf.google.com ~all",
      reason: "Publish baseline SPF record (replace include with your ESP).",
    });
  } else if (report.spf.lookupCount > 10) {
    issues.push({
      severity: "CRITICAL",
      code: "SPF_10_LOOKUP_PERMERROR",
      summary: `SPF uses ${report.spf.lookupCount}/10 DNS lookups (RFC 7208 PermError). Emails will fail SPF validation.`,
    });
    dnsRecords.push({
      type: "TXT",
      host: "@",
      value: "v=spf1 ip4:<FLATTENED_CIDR_1> ip4:<FLATTENED_CIDR_2> -all",
      reason: "Flatten nested include: chains into direct ip4:/ip6: CIDRs via MailPulse SPF Flattener.",
    });
  } else if (report.spf.lookupCount >= 9) {
    issues.push({
      severity: "WARN",
      code: "SPF_BUDGET_NEAR_LIMIT",
      summary: `SPF uses ${report.spf.lookupCount}/10 DNS lookups; adding one more SaaS tool will trigger PermError.`,
    });
  }

  if (!report.dkim?.matchedCount) {
    issues.push({
      severity: "HIGH",
      code: "NO_DKIM_SELECTOR_FOUND",
      summary: "None of the 16 common ESP DKIM selectors matched. Enable 2048-bit DKIM signing in your ESP.",
    });
  }

  if (!report.dmarc?.present) {
    issues.push({
      severity: "CRITICAL",
      code: "MISSING_DMARC",
      summary: "Missing _dmarc record. Violates 2026 Gmail & Yahoo bulk sender rules.",
    });
    dnsRecords.push({
      type: "TXT",
      host: "_dmarc",
      value: `v=DMARC1; p=quarantine; pct=100; rua=mailto:dmarc@${domain}`,
      reason: "Publish DMARC enforcement with aggregate telemetry.",
    });
  } else if (report.dmarc.policy === "none") {
    issues.push({
      severity: "MEDIUM",
      code: "DMARC_POLICY_NONE",
      summary: "DMARC is in monitor-only p=none mode; spoofed mail is not quarantined.",
    });
    dnsRecords.push({
      type: "TXT",
      host: "_dmarc",
      value: `v=DMARC1; p=quarantine; pct=100; rua=mailto:dmarc@${domain}`,
      reason: "Upgrade DMARC from p=none to p=quarantine (then p=reject).",
    });
  }

  if (!report.tlsRpt?.present) {
    dnsRecords.push({
      type: "TXT",
      host: "_smtp._tls",
      value: `v=TLSRPTv1; rua=mailto:tlsrpt@${domain}`,
      reason: "Optional RFC 8460 TLS failure telemetry.",
    });
  }

  return { issues, dnsRecords };
}
