/**
 * x402 Payment Required (v2 + v1) verification and settlement via PayAI Facilitator on Base Mainnet.
 */

import { BASE_USDC_ADDRESS, FACILITATOR_URL, PAYMENT_PORTAL, PAY_TO_ADDRESS } from "./config.js";

export function buildPaymentRequirements({ amountAtomic, resourceUrl, description }) {
  return {
    scheme: "exact",
    network: "eip155:8453",
    amount: String(amountAtomic),
    asset: BASE_USDC_ADDRESS,
    payTo: PAY_TO_ADDRESS,
    maxTimeoutSeconds: 120,
    extra: {
      name: "USD Coin",
      version: "2",
      resource: resourceUrl,
      description,
    },
  };
}

export function buildPaymentRequiredBody({
  amountAtomic,
  resourceUrl,
  description,
}) {
  const requirements = buildPaymentRequirements({ amountAtomic, resourceUrl, description });
  const priceUsd = (Number(amountAtomic) / 1e6).toFixed(4).replace(/0+$/, "").replace(/\.$/, "");

  return {
    x402Version: 2,
    error: "Payment Required",
    message: `This endpoint requires $${priceUsd} USDC on Base (eip155:8453) via x402.`,
    resource: {
      url: resourceUrl,
      description,
      mimeType: "application/json",
    },
    accepts: [requirements],
    extensions: {
      bazaar: {
        name: "MailPulse x402",
        discoverable: true,
        category: "verification",
        tags: ["email-deliverability", "spf", "dkim", "dmarc", "outreach", "base-usdc", "x402"],
        info: {
          input: {
            type: "http",
            method: "GET",
            queryParams: {
              domain: "resend.com",
              subject: "Quick question about your Q1 stack",
              body: "Hi team, sharing our short deliverability checklist. Reply opt-out anytime.",
            },
            headers: {
              "PAYMENT-SIGNATURE": "x402 EIP-3009 USDC payment signature (Base mainnet)",
            },
          },
          output: {
            type: "json",
            example: {
              domain: "resend.com",
              score: 94,
              grade: "A",
              verdict: "INBOX_READY",
              spf: { lookupCount: 5, maxLookups: 10, status: "PASS" },
              dkim: { matchedCount: 2 },
              dmarc: { policy: "reject", gmail2026Compliant: true },
            },
          },
        },
        schema: {
          $schema: "https://json-schema.org/draft/2020-12/schema",
          type: "object",
          properties: {
            input: {
              type: "object",
              properties: {
                method: { type: "string", const: "GET" },
                queryParams: {
                  type: "object",
                  properties: {
                    domain: { type: "string", description: "Public sending domain (e.g. resend.com)" },
                    subject: { type: "string", description: "Optional email subject line to lint" },
                    body: { type: "string", description: "Optional email body copy to lint" },
                  },
                  required: ["domain"],
                },
              },
              required: ["method", "queryParams"],
            },
            output: {
              type: "object",
              properties: {
                type: { type: "string", const: "json" },
                example: { type: "object" },
              },
            },
          },
        },
      },
    },
    human_fallback: {
      payment_portal: PAYMENT_PORTAL,
      ens: "gewenbo.eth",
      wallet: PAY_TO_ADDRESS,
      note: "For the $19 MailPulse Deliverability & Outreach Ops Kit ZIP, visit https://mailpulse.psyverse.fun/#checkout or https://psyverse.fun/payment.",
    },
  };
}

export function encodeBase64Json(obj) {
  return Buffer.from(JSON.stringify(obj), "utf8").toString("base64");
}

export function extractPaymentHeader(headers, meta = null) {
  const rawV2 = headers["payment-signature"] || headers["PAYMENT-SIGNATURE"];
  const rawV1 = headers["x-payment"] || headers["X-PAYMENT"];
  const raw = rawV2 || rawV1;
  if (!raw) return null;
  try {
    const decoded = JSON.parse(Buffer.from(String(raw).trim(), "base64").toString("utf8"));
    return { raw: String(raw).trim(), version: rawV2 ? 2 : 1, payload: decoded, meta };
  } catch {
    return { raw: String(raw).trim(), version: rawV2 ? 2 : 1, payload: raw, meta };
  }
}

function normalizePaymentPayload(decodedPayload, requirements, version = 2) {
  if (!decodedPayload || typeof decodedPayload !== "object") return decodedPayload;
  if (version === 1) return { ...decodedPayload, x402Version: 1 };
  if (decodedPayload.accepted?.amount) return decodedPayload;
  return {
    ...decodedPayload,
    x402Version: 2,
    accepted: {
      ...requirements,
      ...(decodedPayload.accepted || {}),
      amount: String(decodedPayload.accepted?.amount || requirements.amount),
    },
  };
}

export async function verifyAndSettleX402(
  { headers, amountAtomic, resourceUrl, description },
  fetchImpl = fetch
) {
  const extracted = extractPaymentHeader(headers);
  if (!extracted) return { ok: false, status: 402, reason: "missing_payment_header" };

  const v2Requirements = buildPaymentRequirements({ amountAtomic, resourceUrl, description });
  const version = Number(extracted.payload?.x402Version || (extracted.payload?.network === "base" ? 1 : 0) || extracted.version || 2);
  const paymentPayload = normalizePaymentPayload(extracted.payload, v2Requirements, version);
  const paymentRequirements =
    version === 1
      ? {
          scheme: "exact",
          network: "base",
          maxAmountRequired: String(amountAtomic),
          resource: resourceUrl,
          description,
          mimeType: "application/json",
          payTo: PAY_TO_ADDRESS,
          maxTimeoutSeconds: 120,
          asset: BASE_USDC_ADDRESS,
          extra: { name: "USD Coin", version: "2" },
        }
      : v2Requirements;
  const body = {
    x402Version: version,
    paymentPayload,
    paymentRequirements,
  };

  try {
    const verifyRes = await fetchImpl(`${FACILITATOR_URL}/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!verifyRes.ok) return { ok: false, status: 402, reason: `facilitator_verify_http_${verifyRes.status}` };
    const verifyData = await verifyRes.json();
    if (!verifyData?.isValid) return { ok: false, status: 402, reason: verifyData?.invalidReason || "invalid_payment" };

    const settleRes = await fetchImpl(`${FACILITATOR_URL}/settle`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!settleRes.ok) return { ok: false, status: 402, reason: `facilitator_settle_http_${settleRes.status}` };
    const settleData = await settleRes.json();
    if (!settleData?.success) return { ok: false, status: 402, reason: settleData?.errorReason || "settle_failed" };

    return {
      ok: true,
      txHash: settleData.transaction || settleData.txHash || "",
      network: settleData.network || "eip155:8453",
      payer: settleData.payer || verifyData.payer || "",
      settlement: settleData,
    };
  } catch (err) {
    return { ok: false, status: 402, reason: `facilitator_error:${err.message}` };
  }
}
