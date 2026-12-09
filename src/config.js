/**
 * Configuration & constants for MailPulse x402.
 */

export const SERVICE_ID = "mailpulse-x402";
export const SERVICE_NAME = "MailPulse x402";
export const SERVICE_VERSION = "1.0.0";
export const CANONICAL_URL = "https://mailpulse.psyverse.fun";
export const REPO_URL = "https://github.com/gewenbo01-debug/mailpulse-x402";
export const HUB_URL = "https://sovereign-ai.psyverse.fun";

export const PAY_TO_ADDRESS = "0x240C74A953Fc04Fe8cD713c68b53e94d9b449F8C";
export const BASE_USDC_ADDRESS = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
export const FACILITATOR_URL = process.env.X402_FACILITATOR_URL || "https://facilitator.payai.network";
export const PAYMENT_PORTAL = "https://psyverse.fun/payment";
export const PAYPAL_URL = "https://paypal.me/gewenbo888/19";

export const LICENSE_SIGNING_SECRET =
  process.env.MAILPULSE_LICENSE_SECRET || "mailpulse-x402-sovereign-deliverability-secret-2026";

export const PRICING = {
  deliverabilityAuditAtomic: "8000", // $0.008 USDC on Base
  deliverabilityAuditUsd: "0.008",
  kitUsd: 19,
  bundleUsd: 59,
};

export const EVM_PAYMENT_CHAINS = {
  base: {
    id: "base",
    name: "Base",
    chainId: 8453,
    rpc: process.env.BASE_RPC_URL || "https://mainnet.base.org",
    explorer: "https://basescan.org/tx/",
    decimals: 6,
    tokens: {
      USDC: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
    },
  },
  arbitrum: {
    id: "arbitrum",
    name: "Arbitrum One",
    chainId: 42161,
    rpc: process.env.ARBITRUM_RPC_URL || "https://arb1.arbitrum.io/rpc",
    explorer: "https://arbiscan.io/tx/",
    decimals: 6,
    tokens: {
      USDC: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831",
      USDT: "0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9",
    },
  },
  polygon: {
    id: "polygon",
    name: "Polygon",
    chainId: 137,
    rpc: process.env.POLYGON_RPC_URL || "https://polygon-rpc.com",
    explorer: "https://polygonscan.com/tx/",
    decimals: 6,
    tokens: {
      USDC: "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359",
      USDT: "0xc2132D05D31c914a87C6611C10748AEb04B58e8F",
    },
  },
  ethereum: {
    id: "ethereum",
    name: "Ethereum Mainnet",
    chainId: 1,
    rpc: process.env.ETH_RPC_URL || "https://ethereum-rpc.publicnode.com",
    explorer: "https://etherscan.io/tx/",
    decimals: 6,
    tokens: {
      USDC: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
      USDT: "0xdAC17F958D2ee523a2206206994597C13D831ec7",
    },
  },
  optimism: {
    id: "optimism",
    name: "Optimism",
    chainId: 10,
    rpc: process.env.OPTIMISM_RPC_URL || "https://mainnet.optimism.io",
    explorer: "https://optimistic.etherscan.io/tx/",
    decimals: 6,
    tokens: {
      USDC: "0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85",
      USDT: "0x94b008aA00579c1307B0EF2c499aD98a8ce58e58",
    },
  },
};

export const GUIDE_SLUGS = [
  {
    slug: "spf-10-dns-lookup-limit-fix",
    title: "How to Fix the RFC 7208 SPF 10-DNS-Lookup PermError Limit",
    h1: "RFC 7208 SPF 10-DNS-Lookup Limit: Why Cold Emails Silently Bounce",
    summary:
      "Combining Google Workspace, HubSpot, SendGrid, and Zendesk in one SPF record quickly triggers 11–18 nested DNS lookups and an instant PermError.",
    faqs: [
      {
        q: "How many DNS lookups does SPF allow before failing?",
        a: "RFC 7208 enforces a hard cap of 10 DNS-querying mechanisms (include, a, mx, ptr, exists, redirect) per evaluation. Lookup #11 causes a permanent PermError.",
      },
      {
        q: "Do ip4 and ip6 mechanisms count toward the 10-lookup limit?",
        a: "No. Literal ip4: and ip6: CIDR ranges require zero DNS queries, which is why SPF flattening replaces nested include: trees with IP CIDRs.",
      },
    ],
  },
  {
    slug: "google-workspace-dmarc-2026-requirements",
    title: "Gmail & Yahoo 2026 Bulk Sender DMARC, SPF & One-Click Unsubscribe Rules",
    h1: "2026 Gmail & Yahoo Sender Mandate: DMARC, DKIM & List-Unsubscribe Checklist",
    summary:
      "Bulk and transactional domains sending 5,000+ emails/day—or triggering spam complaints above 0.3%—require aligned SPF+DKIM, published DMARC, and RFC 8058 unsubscribe headers.",
    faqs: [
      {
        q: "Is p=none enough for DMARC in 2026?",
        a: "p=none satisfies baseline syntax, but Gmail/Yahoo deliverability signals strongly favor p=quarantine or p=reject with rua= telemetry and 100% DKIM alignment.",
      },
      {
        q: "What spam complaint rate causes domain throttling?",
        a: "Keep user-reported spam below 0.10% and never cross the hard 0.30% ceiling in Google Postmaster Tools.",
      },
    ],
  },
  {
    slug: "resend-vs-postmark-deliverability",
    title: "Resend vs Postmark vs AWS SES: Transactional & SaaS Deliverability Audit",
    h1: "Resend vs Postmark vs AWS SES (2026): DKIM Selectors, IP Pools & Bounce Traps",
    summary:
      "Compare DNS verification, DKIM key strength, DMARC alignment, and webhook bounce handling across Resend, Postmark, SendGrid, Mailgun, and AWS SES.",
    faqs: [
      {
        q: "Why should marketing and transactional mail use separate subdomains?",
        a: "Sending cold outreach or marketing blasts from your root domain risks damaging the reputation of password-reset and receipt emails.",
      },
      {
        q: "Which DKIM selectors do major ESPs use?",
        a: "Google Workspace uses google; Microsoft 365 uses selector1/selector2; Resend uses resend; Postmark uses pm; SendGrid uses s1/s2; Mailchimp uses k1/k2.",
      },
    ],
  },
  {
    slug: "cold-email-spam-words-checklist",
    title: "Cold Email Pre-Send Spam Trigger & Link-Ratio Checklist (2026)",
    h1: "Cold Email Spam Linter: Phrases, Link Density & Unsubscribe Signals That Tank Reply Rates",
    summary:
      "Before sending an AI-generated sequence, strip URL shorteners, high-risk urgency words, ALL-CAPS subjects, and oversized link-to-text ratios.",
    faqs: [
      {
        q: "Why do URL shorteners like bit.ly hurt cold email placement?",
        a: "Spammers abuse public redirectors to hide phishing domains, so enterprise filters heavily penalize bit.ly and tinyurl links in cold sequences.",
      },
      {
        q: "How many links should a cold outreach email contain?",
        a: "Zero or at most one clean domain link in plain text—never embed 3+ tracked links or heavy HTML images on first touch.",
      },
    ],
  },
  {
    slug: "dkim-selector-lookup-guide",
    title: "Multi-Provider DKIM Selector Lookup Guide (16 Common ESPs)",
    h1: "How to Find & Verify Hidden DKIM Selectors Across 16 Email Providers",
    summary:
      "Because DNS has no wildcard selector listing, auditors must probe provider-specific _domainkey records for Google, M365, Resend, Postmark, SES, and SendGrid.",
    faqs: [
      {
        q: "Why does a domain look broken when you only query default._domainkey?",
        a: "Most modern ESPs never use the 'default' selector—they publish records under selectors like google, selector1, resend, or s1.",
      },
      {
        q: "Should DKIM keys be 1024-bit or 2048-bit RSA?",
        a: "Always publish 2048-bit RSA keys whenever your DNS provider supports 256+ character split TXT strings; 512-bit keys are rejected outright.",
      },
    ],
  },
];
