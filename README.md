# MailPulse x402 · Email Deliverability, SPF 10-Lookup & DKIM Preflight

[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-gewenbo01-debug-mailpulse-x402-b0a20b7e/badge.svg)](https://www.tensorblock.co/mcp/servers/github-gewenbo01-debug-mailpulse-x402-b0a20b7e)

Catch RFC 7208 >10-DNS-lookup SPF PermErrors, missing 2026 DMARC enforcement, unverified DKIM selectors, and outreach spam triggers before emails hit spam.

## Links

- **Live App:** [mailpulse.psyverse.fun](https://mailpulse.psyverse.fun)
- **Free MV3 Chrome Extension (.zip):** [mailpulse.psyverse.fun/extension.zip](https://mailpulse.psyverse.fun/extension.zip)
- **Remote MCP:** `https://mailpulse.psyverse.fun/mcp`
- **x402 Paid Endpoint ($0.008 Base USDC):** `https://mailpulse.psyverse.fun/api/deliverability-audit`
- **All-14-Kit Sovereign AI Bundle ($59, Save $277):** [sovereign-ai.psyverse.fun](https://sovereign-ai.psyverse.fun)
- **GitHub:** [github.com/gewenbo01-debug/mailpulse-x402](https://github.com/gewenbo01-debug/mailpulse-x402)

## Quick CLI / Local stdio MCP

```bash
npx -y github:gewenbo01-debug/mailpulse-x402 --scan resend.com
npx -y github:gewenbo01-debug/mailpulse-x402 --stdio
```

## Features

- **Zero-SSRF Recursive SPF Walker:** Expands nested `include:` and `redirect=` chains up to depth 5 to count exact RFC 7208 DNS lookups against the 10-lookup cap.
- **16-Selector Concurrent DKIM Prober:** Checks Google Workspace, Microsoft 365, Resend, Postmark, SendGrid, Mailchimp, Amazon SES, Mailgun, Mandrill & custom selectors.
- **2026 Gmail/Yahoo DMARC + MTA-STS + TLS-RPT + BIMI Audit** + ready-to-paste DNS fixes.
- **Cold-Email Copy Spam Linter** + **Free MV3 Chrome Extension** + **$19 Ops Kit ZIP** (5-chain USDC/USDT + PayPal + WeChat/Alipay).

## About

Part of the [Psyverse](https://psyverse.fun) portfolio by [Gewenbo](https://psyverse.fun).
