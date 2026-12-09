import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  auditDomainDeliverability,
  isSafePublicDomain,
  lintEmailCopy,
  resolveSpfTree,
} from "../src/analyzer.js";
import { routeRequest } from "../src/router.js";
import { buildChromeExtensionZip, buildZipBuffer, verifyOnChainStablecoinOrder, verifyOrderToken } from "../src/txVerifier.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function makeMockResolver(zoneMap) {
  return {
    async resolveTxt(name) {
      return zoneMap[name]?.txt || [];
    },
    async resolveMx(name) {
      return zoneMap[name]?.mx || [];
    },
    async resolveCnameOrTxt(name) {
      const hit = zoneMap[name];
      if (!hit) return { found: false, kind: null, value: "" };
      return { found: true, kind: hit.kind || "TXT", value: hit.txt?.[0] || hit.cname || "" };
    },
  };
}

// 1. SSRF / Private Domain Validation
assert.equal(isSafePublicDomain("127.0.0.1").ok, false);
assert.equal(isSafePublicDomain("localhost").ok, false);
assert.equal(isSafePublicDomain("internal.local").ok, false);
assert.equal(isSafePublicDomain("169.254.169.254").ok, false);
assert.equal(isSafePublicDomain("founder@Resend.com").domain, "resend.com");
console.log("PASS 1: SSRF & domain normalization");

// 2. Recursive SPF 10-Lookup Trap Detection
const bloatedResolver = makeMockResolver({
  "trap.example": {
    mx: [{ priority: 10, exchange: "aspmx.l.google.com" }],
    txt: ["v=spf1 include:a.example include:b.example a mx ~all"],
  },
  "a.example": {
    txt: ["v=spf1 include:c.example a mx include:d.example ~all"],
  },
  "b.example": {
    txt: ["v=spf1 include:e.example include:f.example a mx ~all"],
  },
  "c.example": { txt: ["v=spf1 ip4:1.1.1.0/24 -all"] },
  "d.example": { txt: ["v=spf1 ip4:2.2.2.0/24 -all"] },
  "e.example": { txt: ["v=spf1 ip4:3.3.3.0/24 -all"] },
  "f.example": { txt: ["v=spf1 ip4:4.4.4.0/24 -all"] },
  "_dmarc.trap.example": { txt: ["v=DMARC1; p=none"] },
});

const spfRes = await resolveSpfTree("trap.example", bloatedResolver);
assert.equal(spfRes.lookupCount, 12);
assert.equal(spfRes.status, "PERMERROR_OVER_10");
const trapAudit = await auditDomainDeliverability("trap.example", { resolver: bloatedResolver });
assert.equal(trapAudit.spf.status, "PERMERROR_OVER_10");
assert.equal(trapAudit.dmarc.policy, "none");
assert.ok(trapAudit.fixes.issues.some((i) => i.code === "SPF_10_LOOKUP_PERMERROR"));
console.log("PASS 2: Recursive SPF >10 lookup PermError detection");

// 3. Copy Spam Linter
const badLint = lintEmailCopy({
  subject: "ACT NOW!!! 100% FREE GUARANTEED",
  body: "Make money fast via https://bit.ly/deal1 and https://example.com/a and https://example.com/b",
});
assert.equal(badLint.riskLevel, "HIGH");
assert.ok(badLint.findings.length >= 4);
const goodLint = lintEmailCopy({
  subject: "Quick question on your SPF setup",
  body: "Hi team, noticed your DMARC is missing rua telemetry. Reply stop receiving anytime.",
});
assert.equal(goodLint.riskLevel, "LOW");
console.log("PASS 3: Cold-email spam linter");

// 4. ZIP builders & 5-chain USDC/USDT tx verification
const kitZip = buildZipBuffer();
const extZip = buildChromeExtensionZip();
assert.equal(kitZip.subarray(0, 2).toString(), "PK");
assert.equal(extZip.subarray(0, 2).toString(), "PK");

const mockFetch = async () => ({
  ok: true,
  json: async () => ({
    result: {
      status: "0x1",
      from: "0x1111111111111111111111111111111111111111",
      logs: [
        {
          address: "0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9", // Arbitrum USDT
          topics: [
            "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
            "0x0000000000000000000000001111111111111111111111111111111111111111",
            "0x000000000000000000000000240c74a953fc04fe8cd713c68b53e94d9b449f8c",
          ],
          data: "0x" + (19_000_000).toString(16),
        },
      ],
    },
  }),
});
const txRes = await verifyOnChainStablecoinOrder(
  { chain: "arbitrum", txHash: "0x" + "a".repeat(64) },
  mockFetch
);
assert.equal(txRes.verified, true);
assert.equal(txRes.amountUsd, 19);
assert.equal(verifyOrderToken(txRes.token).valid, true);
console.log("PASS 4: ZIP archives & 5-chain USDC/USDT verification");

// 5. HTTP Server + 402-first + MCP + Extension download + HEAD routes
const server = http.createServer((req, res) => routeRequest(req, res, { resolver: bloatedResolver }));
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const port = server.address().port;
const base = `http://127.0.0.1:${port}`;

try {
  for (const p of ["/", "/extension.zip", "/api/health", "/.well-known/x402.json", "/.well-known/mcp.json", "/openapi.json", "/llms.txt", "/sitemap.xml", "/robots.txt", "/icon.svg", "/guides/spf-10-dns-lookup-limit-fix", "/report?domain=trap.example", "/badge.svg?domain=trap.example", "/api/scan?domain=trap.example"]) {
    const g = await fetch(`${base}${p}`);
    assert.equal(g.status, 200, `GET ${p} failed with ${g.status}`);
    const h = await fetch(`${base}${p}`, { method: "HEAD" });
    assert.equal(h.status, 200, `HEAD ${p} failed with ${h.status}`);
  }

  const paid = await fetch(`${base}/api/deliverability-audit?domain=trap.example`);
  assert.equal(paid.status, 402);
  assert.ok(paid.headers.get("payment-required"));
  assert.ok((paid.headers.get("access-control-expose-headers") || "").includes("PAYMENT-REQUIRED"));

  const mcpList = await fetch(`${base}/mcp`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
  }).then((r) => r.json());
  assert.equal(mcpList.result.tools.length, 4);
  assert.ok(mcpList.result.tools.every((t) => t.annotations?.readOnlyHint === true));
  console.log("PASS 5: HTTP GET/HEAD, 402-first, Chrome Extension ZIP & MCP server");
} finally {
  server.close();
}

// 6. CLI stdio round-trip
await new Promise((resolve, reject) => {
  const cliPath = path.resolve(__dirname, "../bin/cli.mjs");
  const child = spawn("node", [cliPath, "--stdio"]);
  let out = "";
  child.stdout.on("data", (d) => {
    out += d.toString();
    if (out.includes("audit_domain_deliverability")) {
      child.kill();
      resolve();
    }
  });
  child.on("error", reject);
  child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 9, method: "tools/list" }) + "\n");
  setTimeout(() => {
    child.kill();
    reject(new Error("CLI stdio timeout"));
  }, 4000);
});
console.log("PASS 6: CLI --stdio MCP round-trip");
