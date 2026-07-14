#!/usr/bin/env node
/**
 * X.com Publisher for Bankr Capability Cards
 *
 * Reads cards.json, formats tweets, posts via X API v2.
 * Usage:
 *   X_API_KEY=... X_API_SECRET=... node x-publisher.js
 *   X_API_KEY=... X_API_SECRET=... node x-publisher.js --dry-run
 *   X_API_KEY=... X_API_SECRET=... node x-publisher.js --category defi_crypto
 *   X_API_KEY=... X_API_SECRET=... node x-publisher.js --task risk_assessment
 */

import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { createHmac } from "crypto";

const __dirname = dirname(fileURLToPath(import.meta.url));

// Config
const CARDS_PATH = join(__dirname, "cards.json");
const RATE_LIMIT_MS = 60_000; // 1 tweet per minute (free tier)
const DRY_RUN = process.argv.includes("--dry-run");

// Parse filters
const catIdx = process.argv.indexOf("--category");
const taskIdx = process.argv.indexOf("--task");
const filterCategory = catIdx > -1 ? process.argv[catIdx + 1] : null;
const filterTask = taskIdx > -1 ? process.argv[taskIdx + 1] : null;

// X API v2 OAuth 1.0a
const API_KEY = process.env.X_API_KEY || "";
const API_SECRET = process.env.X_API_SECRET || "";
const ACCESS_TOKEN = process.env.X_ACCESS_TOKEN || "";
const ACCESS_SECRET = process.env.X_ACCESS_SECRET || "";

function generateOAuthHeader(method, url, params) {
  const oauth = {
    oauth_consumer_key: API_KEY,
    oauth_nonce: Math.random().toString(36).substring(2),
    oauth_signature_method: "HMAC-SHA1",
    oauth_timestamp: Math.floor(Date.now() / 1000).toString(),
    oauth_token: ACCESS_TOKEN,
    oauth_version: "1.0",
  };

  const allParams = { ...oauth, ...params };
  const sortedParams = Object.keys(allParams)
    .sort()
    .map(k => `${encodeURIComponent(k)}=${encodeURIComponent(allParams[k])}`)
    .join("&");

  const signatureBase = `${method}&${encodeURIComponent(url)}&${encodeURIComponent(sortedParams)}`;
  const signingKey = `${encodeURIComponent(API_SECRET)}&${encodeURIComponent(ACCESS_SECRET)}`;
  const signature = createHmac("sha1", signingKey).update(signatureBase).digest("base64");

  oauth.oauth_signature = signature;
  return "OAuth " + Object.keys(oauth)
    .sort()
    .map(k => `${k}="${encodeURIComponent(oauth[k])}"`)
    .join(", ");
}

async function postTweet(text) {
  const url = "https://api.x.com/2/tweets";
  const body = JSON.stringify({ text });

  const authHeader = generateOAuthHeader("POST", url, {});
  const resp = await fetch(url, {
    method: "POST",
    headers: {
      "Authorization": authHeader,
      "Content-Type": "application/json",
    },
    body,
  });

  const data = await resp.json();
  if (data.errors) {
    console.error("  X API Error:", JSON.stringify(data.errors));
    return null;
  }
  return data.data?.id;
}

function formatTweet(card) {
  const emoji = {
    risk_assessment: "🔍",
    threat_detection: "🛡️",
    calculation: "🧮",
    verification: "✅",
    optimization: "⚡",
    generation: "🏭",
    analysis: "📊",
    classification: "🏷️",
    forecasting: "📈",
    compliance: "⚖️",
    investigation: "🔎",
    utility: "🔧",
  }[card.task] || "🔧";

  const costStr = card.cost < 0.01 ? "<$0.01" : `$${card.cost}`;

  return `${emoji} ${card.cap.replace(/-/g, " ").toUpperCase()}

Task: ${card.task.replace(/_/g, " ")}
When: ${card.when.replace(/_/g, " ")}
Gain: ${card.gain.replace(/_/g, " ")}
Pay: x402 (USDC)
Cost: ${costStr}/call
Hub: ${card.hub}

#x402 #AIagent #Bankr #Web3 #DeFi`;
}

async function main() {
  const cards = JSON.parse(readFileSync(CARDS_PATH, "utf8"));

  let filtered = cards;
  if (filterCategory) filtered = filtered.filter(c => c.category === filterCategory);
  if (filterTask) filtered = filtered.filter(c => c.task === filterTask);

  console.log(`Cards: ${filtered.length} / ${cards.length} total`);
  console.log(`Dry run: ${DRY_RUN}`);
  console.log(`Category filter: ${filterCategory || "none"}`);
  console.log(`Task filter: ${filterTask || "none"}`);
  console.log("---");

  if (!API_KEY && !DRY_RUN) {
    console.error("ERROR: Set X_API_KEY, X_API_SECRET, X_ACCESS_TOKEN, X_ACCESS_SECRET");
    console.error("Get tokens at: https://developer.x.com/en/portal/dashboard");
    process.exit(1);
  }

  let posted = 0;
  for (const card of filtered) {
    const tweet = formatTweet(card);
    console.log(`\n[${posted + 1}/${filtered.length}] ${card.cap}`);
    console.log(tweet);

    if (!DRY_RUN) {
      const id = await postTweet(tweet);
      if (id) {
        console.log(`  ✓ Posted: https://x.com/i/status/${id}`);
        posted++;
      } else {
        console.log(`  ✗ Failed`);
      }
      // Rate limit
      if (posted < filtered.length) {
        console.log(`  Waiting ${RATE_LIMIT_MS / 1000}s...`);
        await new Promise(r => setTimeout(r, RATE_LIMIT_MS));
      }
    } else {
      posted++;
    }
  }

  console.log(`\nDone: ${posted} tweets ${DRY_RUN ? "previewed" : "posted"}`);
}

main().catch(console.error);
