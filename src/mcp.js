/**
 * Streamable HTTP & stdio MCP Server for MailPulse x402.
 */

import {
  auditDomainDeliverability,
  createDnsResolver,
  isSafePublicDomain,
  lintEmailCopy,
  resolveSpfTree,
} from "./analyzer.js";
import { PRICING, SERVICE_ID, SERVICE_NAME, SERVICE_VERSION } from "./config.js";
import { buildPaymentRequiredBody, encodeBase64Json, extractPaymentHeader, verifyAndSettleX402 } from "./x402.js";

const TOOL_LIST = [
  {
    name: "audit_domain_deliverability",
    description:
      "Run a free live DNS deliverability audit for any public domain: recursive RFC 7208 SPF 10-lookup count, 16-selector DKIM probe, DMARC 2026 compliance, MX ESP fingerprint, MTA-STS & TLS-RPT.",
    annotations: {
      title: "Free Domain Deliverability Audit",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        domain: { type: "string", description: "Public domain or email address (e.g. resend.com)" },
        subject: { type: "string", description: "Optional email subject line to lint" },
        body: { type: "string", description: "Optional email body copy to lint" },
        sample: { type: "boolean", description: "Use offline calibration sample (default false)" },
      },
      required: ["domain"],
    },
  },
  {
    name: "check_spf_lookup_budget",
    description:
      "Recursively expand SPF include: and redirect= chains to compute exact RFC 7208 DNS lookup count out of the 10-lookup hard cap before emails hit PermError.",
    annotations: {
      title: "Recursive SPF 10-Lookup Budget Checker",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        domain: { type: "string", description: "Public sending domain (e.g. resend.com)" },
      },
      required: ["domain"],
    },
  },
  {
    name: "lint_outreach_copy",
    description:
      "Lint an outbound email subject and body for spam trigger phrases, URL shorteners, link density, ALL-CAPS subjects, and missing opt-out cues.",
    annotations: {
      title: "Cold Email Copy Spam Linter",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        subject: { type: "string", description: "Email subject line" },
        body: { type: "string", description: "Email body text" },
      },
      required: ["subject"],
    },
  },
  {
    name: "deliverability_audit_paid",
    description:
      "Paid deep deliverability audit + copy-paste DNS fix records via Base USDC x402 ($0.008 per call).",
    annotations: {
      title: "Deep Deliverability Audit (x402 Paid)",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        domain: { type: "string", description: "Public sending domain (e.g. resend.com)" },
        subject: { type: "string", description: "Optional email subject" },
        body: { type: "string", description: "Optional email body" },
      },
      required: ["domain"],
    },
  },
];

function jsonRpcResult(id, result) {
  return { jsonrpc: "2.0", id: id ?? null, result };
}

function jsonRpcError(id, code, message, data = undefined) {
  const error = { code, message };
  if (data !== undefined) error.data = data;
  return { jsonrpc: "2.0", id: id ?? null, error };
}

export async function handleMcpRequest({ body, headers = {}, baseUrl }, deps = {}) {
  if (!body || typeof body !== "object") {
    return { status: 400, body: jsonRpcError(null, -32600, "Invalid JSON-RPC request") };
  }

  const { id, method, params = {} } = body;

  if (method === "initialize") {
    return {
      status: 200,
      body: jsonRpcResult(id, {
        protocolVersion: "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: SERVICE_ID, title: SERVICE_NAME, version: SERVICE_VERSION },
      }),
    };
  }

  if (method === "notifications/initialized" || method === "ping") {
    return { status: 200, body: jsonRpcResult(id, {}) };
  }

  if (method === "tools/list") {
    return { status: 200, body: jsonRpcResult(id, { tools: TOOL_LIST }) };
  }

  if (method === "tools/call") {
    const toolName = params?.name;
    const args = params?.arguments || {};

    try {
      if (toolName === "audit_domain_deliverability") {
        const result = await auditDomainDeliverability(args.domain || "resend.com", {
          subject: args.subject,
          body: args.body,
          sample: Boolean(args.sample),
          resolver: deps.resolver,
        });
        return {
          status: 200,
          body: jsonRpcResult(id, {
            content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
            structuredContent: result,
          }),
        };
      }

      if (toolName === "check_spf_lookup_budget") {
        const check = isSafePublicDomain(args.domain || "");
        if (!check.ok) {
          return { status: 200, body: jsonRpcError(id, -32602, check.reason) };
        }
        const resolver = deps.resolver || createDnsResolver();
        const spf = await resolveSpfTree(check.domain, resolver, 5);
        return {
          status: 200,
          body: jsonRpcResult(id, {
            content: [{ type: "text", text: JSON.stringify({ domain: check.domain, ...spf }, null, 2) }],
            structuredContent: { domain: check.domain, ...spf },
          }),
        };
      }

      if (toolName === "lint_outreach_copy") {
        const lint = lintEmailCopy({ subject: args.subject, body: args.body });
        return {
          status: 200,
          body: jsonRpcResult(id, {
            content: [{ type: "text", text: JSON.stringify(lint, null, 2) }],
            structuredContent: lint,
          }),
        };
      }

      if (toolName === "deliverability_audit_paid") {
        const check = isSafePublicDomain(args.domain || "resend.com");
        if (!check.ok) {
          return { status: 200, body: jsonRpcError(id, -32602, check.reason) };
        }
        const resourceUrl = `${baseUrl}/api/deliverability-audit`;
        const description = "Deep DNS + copy deliverability audit ($0.008 Base USDC)";
        const paymentSig = extractPaymentHeader(headers, params?._meta);

        if (!paymentSig && !params?._meta?.["x402/payment"]) {
          const reqBody = buildPaymentRequiredBody({
            amountAtomic: PRICING.deliverabilityAuditAtomic,
            resourceUrl,
            description,
          });
          return {
            status: 402,
            headers: { "PAYMENT-REQUIRED": encodeBase64Json(reqBody) },
            body: jsonRpcError(id, -32002, "Payment Required ($0.008 Base USDC via x402)", reqBody),
          };
        }

        const verifyFn = deps.verifyAndSettle || verifyAndSettleX402;
        const settled = await verifyFn({
          headers,
          amountAtomic: PRICING.deliverabilityAuditAtomic,
          resourceUrl,
          description,
        });
        if (!settled.ok) {
          return {
            status: 402,
            body: jsonRpcError(id, -32002, `Payment verification failed: ${settled.reason}`),
          };
        }

        const report = await auditDomainDeliverability(check.domain, {
          subject: args.subject,
          body: args.body,
          resolver: deps.resolver,
        });
        return {
          status: 200,
          headers: { "PAYMENT-RESPONSE": encodeBase64Json(settled.settlement || { txHash: settled.txHash }) },
          body: jsonRpcResult(id, {
            content: [{ type: "text", text: JSON.stringify({ paid: true, txHash: settled.txHash, ...report }, null, 2) }],
            structuredContent: { paid: true, txHash: settled.txHash, ...report },
          }),
        };
      }

      return { status: 200, body: jsonRpcError(id, -32601, `Unknown tool: ${toolName}`) };
    } catch (err) {
      return { status: 200, body: jsonRpcError(id, -32603, err.message) };
    }
  }

  return { status: 200, body: jsonRpcError(id, -32601, `Unsupported MCP method: ${method}`) };
}
