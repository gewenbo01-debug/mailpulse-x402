/**
 * HTTP Router for MailPulse x402 (Vercel Serverless + Node HTTP).
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { auditDomainDeliverability, isSafePublicDomain, lintEmailCopy } from "./analyzer.js";
import { CANONICAL_URL, GUIDE_SLUGS, PRICING, SERVICE_ID, SERVICE_VERSION } from "./config.js";
import {
  buildLlmsTxt,
  buildMcpDiscovery,
  buildOpenApiSpec,
  buildRobotsTxt,
  buildSitemapXml,
  buildX402Discovery,
} from "./discovery.js";
import { handleMcpRequest } from "./mcp.js";
import {
  renderBadgeSvg,
  renderGuidePage,
  renderHomePage,
  renderReportPage,
} from "./pages.js";
import {
  buildChromeExtensionZip,
  buildZipBuffer,
  getKitManifest,
  verifyOnChainStablecoinOrder,
  verifyOrderToken,
} from "./txVerifier.js";
import {
  buildPaymentRequiredBody,
  encodeBase64Json,
  extractPaymentHeader,
  verifyAndSettleX402,
} from "./x402.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ICON_PATH = path.resolve(__dirname, "../public/icon.svg");
const OG_IMAGE_PATH = path.resolve(__dirname, "../public/og.png");

function getBaseUrl(req) {
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  if (!host) return CANONICAL_URL;
  const proto =
    req.headers["x-forwarded-proto"] ||
    (String(host).startsWith("127.0.0.1") || String(host).startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

function corsHeaders(extra = {}) {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS, HEAD",
    "Access-Control-Allow-Headers": "Content-Type, PAYMENT-SIGNATURE, X-PAYMENT, Mcp-Session-Id",
    "Access-Control-Expose-Headers": "PAYMENT-REQUIRED, PAYMENT-RESPONSE, X-PAYMENT-RESPONSE",
    ...extra,
  };
}

function send(res, status, contentType, body, extraHeaders = {}, isHead = false) {
  res.writeHead(status, corsHeaders({ "Content-Type": contentType, ...extraHeaders }));
  res.end(isHead ? undefined : body);
}

function sendJson(res, status, data, extraHeaders = {}, isHead = false) {
  send(res, status, "application/json; charset=utf-8", JSON.stringify(data, null, 2), extraHeaders, isHead);
}

function sendHtml(res, status, html, isHead = false) {
  send(res, status, "text/html; charset=utf-8", html, {}, isHead);
}

function sendText(res, status, text, contentType = "text/plain; charset=utf-8", isHead = false) {
  send(res, status, contentType, text, {}, isHead);
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) return {};
  return JSON.parse(raw);
}

export async function routeRequest(req, res, deps = {}) {
  const rawMethod = (req.method || "GET").toUpperCase();
  const isHead = rawMethod === "HEAD";
  const method = isHead ? "GET" : rawMethod;

  if (rawMethod === "OPTIONS") {
    return send(res, 204, "text/plain; charset=utf-8", "");
  }

  const baseUrl = getBaseUrl(req);
  const urlObj = new URL(req.url || "/", baseUrl);
  const pathname = urlObj.pathname;
  const query = Object.fromEntries(urlObj.searchParams.entries());

  if (pathname === "/icon.svg" && method === "GET") {
    return sendText(res, 200, fs.readFileSync(ICON_PATH, "utf8"), "image/svg+xml; charset=utf-8", isHead);
  }

  if (pathname === "/og.png" && method === "GET" && fs.existsSync(OG_IMAGE_PATH)) {
    return send(res, 200, "image/png", fs.readFileSync(OG_IMAGE_PATH), {}, isHead);
  }

  if (pathname === "/extension.zip" && method === "GET") {
    const zip = buildChromeExtensionZip();
    return send(
      res,
      200,
      "application/zip",
      zip,
      { "Content-Disposition": 'attachment; filename="mailpulse-chrome-extension-v1.0.zip"' },
      isHead
    );
  }

  if (pathname === "/api/health" && method === "GET") {
    return sendJson(res, 200, { ok: true, service: SERVICE_ID, version: SERVICE_VERSION }, {}, isHead);
  }

  if ((pathname === "/.well-known/x402.json" || pathname === "/.well-known/x402") && method === "GET") {
    return sendJson(res, 200, buildX402Discovery(baseUrl), {}, isHead);
  }

  if (pathname === "/.well-known/mcp.json" && method === "GET") {
    return sendJson(res, 200, buildMcpDiscovery(baseUrl), {}, isHead);
  }

  if (pathname === "/openapi.json" && method === "GET") {
    return sendJson(res, 200, buildOpenApiSpec(baseUrl), {}, isHead);
  }

  if (pathname === "/llms.txt" && method === "GET") {
    return sendText(res, 200, buildLlmsTxt(baseUrl), "text/plain; charset=utf-8", isHead);
  }

  if (pathname === "/robots.txt" && method === "GET") {
    return sendText(res, 200, buildRobotsTxt(baseUrl), "text/plain; charset=utf-8", isHead);
  }

  if (pathname === "/sitemap.xml" && method === "GET") {
    return sendText(res, 200, buildSitemapXml(baseUrl), "application/xml; charset=utf-8", isHead);
  }

  if (pathname === "/api/kit-manifest" && method === "GET") {
    return sendJson(res, 200, getKitManifest(), {}, isHead);
  }

  if (pathname === "/api/scan" && method === "GET") {
    const domain = query.domain || "resend.com";
    const result = await auditDomainDeliverability(domain, {
      subject: query.subject,
      body: query.body,
      sample: query.sample === "true" || query.sample === "1",
      resolver: deps.resolver,
    });
    if (result.error) return sendJson(res, result.status || 400, { error: result.error }, {}, isHead);
    return sendJson(res, 200, result, {}, isHead);
  }

  if (pathname === "/api/lint-copy" && method === "POST") {
    try {
      const body = await readJsonBody(req);
      return sendJson(res, 200, lintEmailCopy(body), {}, isHead);
    } catch {
      return sendJson(res, 400, { error: "Invalid JSON body" }, {}, isHead);
    }
  }

  if (pathname === "/api/deliverability-audit" && (method === "GET" || rawMethod === "POST")) {
    const resourceUrl = `${baseUrl}/api/deliverability-audit`;
    const description = "Full live DNS deliverability audit: recursive SPF, 16-selector DKIM, DMARC & copy spam linter ($0.008 Base USDC)";
    const sig = extractPaymentHeader(req.headers);

    // 402-first so discovery crawlers always see payment requirements
    if (!sig) {
      const reqBody = buildPaymentRequiredBody({
        amountAtomic: PRICING.deliverabilityAuditAtomic,
        resourceUrl,
        description,
      });
      return sendJson(res, 402, reqBody, { "PAYMENT-REQUIRED": encodeBase64Json(reqBody) }, isHead);
    }

    const bodyParams = rawMethod === "POST" ? await readJsonBody(req).catch(() => ({})) : {};
    const params = { ...query, ...bodyParams };
    const domain = params.domain || "resend.com";
    const check = isSafePublicDomain(domain);

    if (!check.ok) {
      return sendJson(res, 400, { error: check.reason }, {}, isHead);
    }

    const verifyFn = deps.verifyAndSettle || verifyAndSettleX402;
    const settled = await verifyFn({
      headers: req.headers,
      amountAtomic: PRICING.deliverabilityAuditAtomic,
      resourceUrl,
      description,
    });

    if (!settled.ok) {
      const reqBody = buildPaymentRequiredBody({
        amountAtomic: PRICING.deliverabilityAuditAtomic,
        resourceUrl,
        description,
      });
      return sendJson(
        res,
        402,
        { ...reqBody, verificationError: settled.reason },
        { "PAYMENT-REQUIRED": encodeBase64Json(reqBody) },
        isHead
      );
    }

    const report = await auditDomainDeliverability(check.domain, {
      subject: params.subject,
      body: params.body,
      resolver: deps.resolver,
    });
    const encodedReceipt = encodeBase64Json(settled.settlement || { txHash: settled.txHash });
    return sendJson(
      res,
      200,
      { mode: "deliverability_audit_paid", paid: true, txHash: settled.txHash, payer: settled.payer, ...report },
      { "PAYMENT-RESPONSE": encodedReceipt, "X-PAYMENT-RESPONSE": encodedReceipt },
      isHead
    );
  }

  if (pathname === "/api/verify-tx" && method === "POST") {
    try {
      const body = await readJsonBody(req);
      const result = await verifyOnChainStablecoinOrder(
        { chain: body.chain || "base", txHash: body.txHash },
        deps.fetchImpl || fetch
      );
      return sendJson(res, result.verified ? 200 : 400, result, {}, isHead);
    } catch {
      return sendJson(res, 400, { verified: false, error: "Invalid JSON body" }, {}, isHead);
    }
  }

  if (pathname === "/api/download-kit" && method === "GET") {
    const check = verifyOrderToken(query.token || "");
    if (!check.valid) return sendJson(res, 403, { error: "Invalid or expired download token", reason: check.reason }, {}, isHead);
    const zip = buildZipBuffer();
    return send(
      res,
      200,
      "application/zip",
      zip,
      { "Content-Disposition": 'attachment; filename="mailpulse-deliverability-kit-v1.0.zip"' },
      isHead
    );
  }

  if (pathname === "/mcp") {
    if (method === "GET") {
      return sendJson(res, 200, buildMcpDiscovery(baseUrl), {}, isHead);
    }
    if (method === "POST") {
      try {
        const body = await readJsonBody(req);
        const out = await handleMcpRequest({ body, headers: req.headers, baseUrl }, deps);
        return sendJson(res, out.status, out.body, out.headers || {}, isHead);
      } catch {
        return sendJson(res, 400, { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, {}, isHead);
      }
    }
  }

  if (pathname === "/badge.svg" && method === "GET") {
    const domain = query.domain || "resend.com";
    const report = await auditDomainDeliverability(domain, {
      sample: query.sample === "true" || !isSafePublicDomain(domain).ok,
      resolver: deps.resolver,
    });
    return sendText(res, 200, renderBadgeSvg(report), "image/svg+xml; charset=utf-8", isHead);
  }

  if ((pathname === "/report" || pathname.startsWith("/report/")) && method === "GET") {
    const slugDom = pathname.startsWith("/report/") ? decodeURIComponent(pathname.slice(8)) : "";
    const domain = query.domain || slugDom || "resend.com";
    const report = await auditDomainDeliverability(domain, {
      sample: query.sample === "true" || !isSafePublicDomain(domain).ok,
      resolver: deps.resolver,
    });
    return sendHtml(res, 200, renderReportPage(report), isHead);
  }

  if (pathname.startsWith("/guides/") && method === "GET") {
    const slug = pathname.slice("/guides/".length).replace(/\/+$/, "");
    const guide = GUIDE_SLUGS.find((g) => g.slug === slug);
    if (!guide) return sendJson(res, 404, { error: "Guide not found" }, {}, isHead);
    return sendHtml(res, 200, renderGuidePage(guide), isHead);
  }

  if (pathname === "/" && method === "GET") {
    return sendHtml(res, 200, renderHomePage(getKitManifest()), isHead);
  }

  return sendJson(res, 404, { error: "Not found", path: pathname }, {}, isHead);
}
