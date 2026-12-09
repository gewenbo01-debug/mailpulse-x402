#!/usr/bin/env node
/**
 * MailPulse x402 CLI & Local stdio MCP Server
 * Usage:
 *   mailpulse --stdio
 *   mailpulse --scan resend.com
 *   mailpulse --sample
 *   mailpulse --copy "ACT NOW 100% FREE" "Click https://bit.ly/foo"
 */

import readline from "node:readline";
import { auditDomainDeliverability, lintEmailCopy } from "../src/analyzer.js";
import { CANONICAL_URL } from "../src/config.js";
import { handleMcpRequest } from "../src/mcp.js";

const args = process.argv.slice(2);

if (args.includes("--stdio")) {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on("line", async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const req = JSON.parse(trimmed);
      const out = await handleMcpRequest({ body: req, headers: {}, baseUrl: CANONICAL_URL });
      process.stdout.write(`${JSON.stringify(out.body)}\n`);
    } catch (err) {
      process.stdout.write(
        `${JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: err.message } })}\n`
      );
    }
  });
} else if (args.includes("--sample")) {
  const res = await auditDomainDeliverability("bloat-trap.example", { sample: true });
  console.log(JSON.stringify(res, null, 2));
} else if (args.includes("--copy")) {
  const idx = args.indexOf("--copy");
  const subject = args[idx + 1] || "";
  const body = args[idx + 2] || "";
  console.log(JSON.stringify(lintEmailCopy({ subject, body }), null, 2));
} else {
  const idx = args.indexOf("--scan");
  const domain = idx !== -1 ? args[idx + 1] : args[0] || "resend.com";
  const res = await auditDomainDeliverability(domain, { sample: domain === "bloat-trap.example" });
  console.log(JSON.stringify(res, null, 2));
}
