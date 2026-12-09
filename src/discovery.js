/**
 * Machine-readable discovery documents & XML sitemap for MailPulse x402.
 */

import { GUIDE_SLUGS, PAY_TO_ADDRESS, PRICING, SERVICE_ID, SERVICE_NAME, SERVICE_VERSION } from "./config.js";

export function buildX402Discovery(baseUrl) {
  return {
    version: 2,
    service: SERVICE_ID,
    name: SERVICE_NAME,
    network: "eip155:8453",
    payTo: PAY_TO_ADDRESS,
    resources: [`${baseUrl}/api/deliverability-audit`],
    endpoints: [
      {
        path: "/api/deliverability-audit",
        method: "GET",
        priceUsd: PRICING.deliverabilityAuditUsd,
        amountAtomic: PRICING.deliverabilityAuditAtomic,
        description:
          "Full live DNS deliverability audit: recursive RFC 7208 SPF 10-lookup walker, 16-selector DKIM probe, DMARC/MTA-STS/TLS-RPT/BIMI, copy spam linter & DNS fix records ($0.008 Base USDC).",
      },
    ],
    freeEndpoints: [
      "/api/health",
      "/api/scan",
      "/api/lint-copy",
      "/api/kit-manifest",
      "/extension.zip",
      "/mcp",
    ],
  };
}

export function buildOpenApiSpec(baseUrl) {
  return {
    openapi: "3.1.0",
    info: {
      title: SERVICE_NAME,
      version: SERVICE_VERSION,
      description:
        "Email Deliverability Preflight: recursive RFC 7208 SPF 10-DNS-lookup counter, 16-selector ESP DKIM probe, 2026 Gmail/Yahoo DMARC audit, cold-email spam linter, and MV3 Chrome Extension.",
      "x-guidance":
        "Use FREE GET /api/scan?domain=resend.com for instant DNS preflight or POST /api/lint-copy for cold email spam check. Use PAID GET /api/deliverability-audit?domain=resend.com ($0.008 Base USDC via x402) for machine-verified deep deliverability & copy audit.",
      contact: {
        name: "GeWenbo (gewenbo.eth)",
        url: "https://psyverse.fun/payment",
      },
    },
    servers: [{ url: baseUrl }],
    paths: {
      "/api/health": {
        get: { operationId: "healthCheck", summary: "Service health", security: [], responses: { 200: { description: "OK" } } },
      },
      "/api/scan": {
        get: {
          operationId: "scanDomainFree",
          summary: "Free recursive SPF, 16-selector DKIM, DMARC, MX & MTA-STS audit",
          security: [],
          parameters: [
            { name: "domain", in: "query", required: true, schema: { type: "string" } },
            { name: "subject", in: "query", required: false, schema: { type: "string" } },
            { name: "body", in: "query", required: false, schema: { type: "string" } },
          ],
          responses: { 200: { description: "Deliverability report and copy-paste DNS fixes" } },
        },
      },
      "/api/deliverability-audit": {
        get: {
          operationId: "deliverabilityAuditPaid",
          summary: "Full DNS + copy deliverability audit with DNS fix snippets ($0.008 Base USDC via x402)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: PRICING.deliverabilityAuditUsd, currency: "USD" },
          },
          parameters: [
            { name: "domain", in: "query", required: true, schema: { type: "string" } },
            { name: "subject", in: "query", required: false, schema: { type: "string" } },
            { name: "body", in: "query", required: false, schema: { type: "string" } },
          ],
          responses: {
            200: { description: "Full deliverability audit & remediation snippets" },
            402: { description: "x402 Payment Required" },
          },
        },
      },
      "/api/verify-tx": {
        post: {
          operationId: "verifyKitOrder",
          summary: "Verify 5-chain USDC/USDT txHash ($19 Kit) and issue download token",
          security: [],
          responses: { 200: { description: "Order verified and download token issued" } },
        },
      },
    },
  };
}

export function buildMcpDiscovery(baseUrl) {
  return {
    mcpVersion: "2024-11-05",
    name: SERVICE_NAME,
    serverId: SERVICE_ID,
    version: SERVICE_VERSION,
    transport: "streamable-http",
    endpoint: `${baseUrl}/mcp`,
    openapi: `${baseUrl}/openapi.json`,
    x402: `${baseUrl}/.well-known/x402.json`,
    tools: [
      "audit_domain_deliverability",
      "check_spf_lookup_budget",
      "lint_outreach_copy",
      "deliverability_audit_paid",
    ],
  };
}

export function buildLlmsTxt(baseUrl) {
  const guideLines = GUIDE_SLUGS.map((g) => `- ${g.title}: ${baseUrl}/guides/${g.slug}`);
  return [
    `# ${SERVICE_NAME}`,
    "",
    "> Email Deliverability Preflight: recursive RFC 7208 SPF 10-DNS-lookup detector, 16-selector DKIM prober, DMARC/BIMI/MTA-STS audit, cold-email spam linter, free MV3 Chrome Extension & $19 Ops Kit.",
    "",
    "## Free Tools & Downloads",
    `- Web Auditor UI: ${baseUrl}/`,
    `- Free MV3 Chrome Extension ZIP: ${baseUrl}/extension.zip`,
    `- Shareable Domain Report: ${baseUrl}/report?domain=resend.com`,
    `- Dynamic SVG Badge: ${baseUrl}/badge.svg?domain=resend.com`,
    `- Free DNS Preflight API: ${baseUrl}/api/scan?domain=resend.com`,
    "",
    "## Programmatic SEO Deliverability Guides",
    ...guideLines,
    "",
    `## Paid x402 Endpoint ($${PRICING.deliverabilityAuditUsd} USDC on Base eip155:8453)`,
    `- ${baseUrl}/api/deliverability-audit?domain=resend.com`,
    "",
    "## MCP & Discovery",
    `- Streamable HTTP MCP: ${baseUrl}/mcp`,
    `- OpenAPI 3.1: ${baseUrl}/openapi.json`,
    `- x402 Manifest: ${baseUrl}/.well-known/x402.json`,
    "",
    "## Digital Product Checkout ($19 Kit / $59 All-14-Kit Bundle)",
    `- $19 MailPulse Deliverability & Outreach Ops Kit (10 files incl. SPF Flattener + Chrome Extension + Terraform): ${baseUrl}/#checkout`,
    `- Payment Portal: https://psyverse.fun/payment`,
  ].join("\n");
}

export function buildRobotsTxt(baseUrl) {
  return `User-agent: *\nAllow: /\n\nSitemap: ${baseUrl}/sitemap.xml\n`;
}

export function buildSitemapXml(baseUrl) {
  const urls = [
    `${baseUrl}/`,
    `${baseUrl}/report`,
    ...GUIDE_SLUGS.map((g) => `${baseUrl}/guides/${g.slug}`),
  ];
  const entries = urls
    .map((loc) => `  <url>\n    <loc>${loc}</loc>\n    <changefreq>weekly</changefreq>\n  </url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`;
}
