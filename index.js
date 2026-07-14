#!/usr/bin/env node
/**
 * Bankr Registry MCP Server
 *
 * Central discovery point for 361 x402 capabilities.
 * Agents search by task, category, or keyword — get structured cards.
 * Each card: cap, task, when, gain, pay, cost, hub.
 *
 * Payment: x402 USDC on Base via Bankr.
 * Wallet: 0xc521cc3eae2a6a3cde11c8bde0b46006d6847360
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { z } from "zod";

const __dirname = dirname(fileURLToPath(import.meta.url));

const BANKR_WALLET = "0xc521cc3eae2a6a3cde11c8bde0b46006d6847360";
const BANKR_HUB = `https://bankr.bot/x402/${BANKR_WALLET}`;

// Load capability cards
let CARDS = [];
try {
  const raw = readFileSync(join(__dirname, "cards.json"), "utf8");
  CARDS = JSON.parse(raw);
} catch {
  try {
    const config = JSON.parse(readFileSync(join(__dirname, "../../bankr.x402.json"), "utf8"));
    CARDS = Object.entries(config.services).map(([name, svc]) => ({
      cap: name,
      task: inferTask(name, svc.description),
      when: inferWhen(name),
      gain: inferGain(name, svc.description),
      pay: "x402",
      cost: parseFloat(svc.price) || 0.01,
      hub: `${BANKR_HUB}/${name}`,
      description: svc.description,
      category: inferCategory(name),
    }));
  } catch (e) {
    console.error("Failed to load cards:", e.message);
  }
}

function inferTask(name, desc) {
  const n = name.toLowerCase();
  if (n.includes("risk") || n.includes("score")) return "risk_assessment";
  if (n.includes("detect") || n.includes("monitor")) return "threat_detection";
  if (n.includes("calc") || n.includes("estimat")) return "calculation";
  if (n.includes("check") || n.includes("verify") || n.includes("audit")) return "verification";
  if (n.includes("optim") || n.includes("recommend")) return "optimization";
  if (n.includes("generat") || n.includes("creat")) return "generation";
  if (n.includes("analyz") || n.includes("report")) return "analysis";
  if (n.includes("classif") || n.includes("categor")) return "classification";
  if (n.includes("forecast") || n.includes("predict")) return "forecasting";
  if (n.includes("compli") || n.includes("regulat")) return "compliance";
  if ((desc || "").toLowerCase().includes("trac") || (desc || "").toLowerCase().includes("forensic")) return "investigation";
  return "utility";
}

function inferWhen(name) {
  const n = name.toLowerCase();
  if (n.includes("pre") || n.includes("launch") || n.includes("screen")) return "before_action";
  if (n.includes("monitor") || n.includes("detect")) return "real_time";
  if (n.includes("report") || n.includes("audit") || n.includes("verif")) return "periodic";
  if (n.includes("optim")) return "during_execution";
  return "on_demand";
}

function inferGain(name, desc) {
  const n = name.toLowerCase();
  if (n.includes("risk") || n.includes("scam") || n.includes("rug") || n.includes("honeypot")) return "avoid_loss";
  if (n.includes("optim") || n.includes("save")) return "save_cost";
  if (n.includes("detect") || n.includes("protect")) return "prevent_attack";
  if (n.includes("compli") || n.includes("sanction")) return "stay_compliant";
  if (n.includes("analyz") || n.includes("report")) return "gain_insight";
  if (n.includes("generat") || n.includes("classif")) return "automate_task";
  if (n.includes("calculat") || n.includes("estimat")) return "get_accuracy";
  return "improve_decision";
}

function inferCategory(name) {
  const n = name.toLowerCase();
  if (n.includes("customs") || n.includes("logistics") || n.includes("shipping") || n.includes("freight") || n.includes("incoterm")) return "customs_logistics";
  if (n.includes("defi") || n.includes("wallet") || n.includes("token") || n.includes("yield") || n.includes("liquidity") || n.includes("mev") || n.includes("flash") || n.includes("governance") || n.includes("rug") || n.includes("honeypot") || n.includes("sanction") || n.includes("aml") || n.includes("portfolio") || n.includes("stake") || n.includes("swap") || n.includes("bridge")) return "defi_crypto";
  if (n.includes("quality") || n.includes("fmea") || n.includes("inspection") || n.includes("iso") || n.includes("apqp") || n.includes("ppap") || n.includes("spc") || n.includes("msa") || n.includes("control-chart") || n.includes("gauge")) return "quality";
  if (n.includes("finance") || n.includes("budget") || n.includes("cost") || n.includes("price") || n.includes("npv") || n.includes("roi") || n.includes("cashflow") || n.includes("debt") || n.includes("revenue") || n.includes("margin") || n.includes("depreci") || n.includes("working-capital")) return "finance";
  if (n.includes("hr") || n.includes("hiring") || n.includes("employee") || n.includes("compensation") || n.includes("training") || n.includes("workforce") || n.includes("onboarding") || n.includes("review")) return "hr";
  if (n.includes("legal") || n.includes("contract") || n.includes("nda") || n.includes("compliance") || n.includes("regulatory") || n.includes("insurance") || n.includes("dispute") || n.includes("arbitrat")) return "legal_compliance";
  if (n.includes("manufactur") || n.includes("assembly") || n.includes("process") || n.includes("production") || n.includes("inventory") || n.includes("warehouse") || n.includes("oee") || n.includes("downtime") || n.includes("scrap")) return "manufacturing";
  if (n.includes("agent") || n.includes("orchestrat") || n.includes("workflow") || n.includes("pipeline")) return "agent_infra";
  if (n.includes("forecast") || n.includes("predict") || n.includes("demand")) return "analytics";
  if (n.includes("equipment") || n.includes("ots") || n.includes("vin") || n.includes("homolog") || n.includes("unece") || /r\d{2,3}-checker/.test(n)) return "equipment_homologation";
  return "general";
}

// MCP Server
const server = new McpServer({
  name: "bankr-registry",
  version: "1.0.0",
});

// Tool 1: Search capabilities
server.tool(
  "search_capabilities",
  "Search Bankr x402 capabilities by task, category, or keyword. Returns structured cards with: cap, task, when, gain, pay, cost, hub. 361 capabilities available for AI agents.",
  {
    query: z.string().describe("Search query: task type (risk_assessment, calculation, verification) or keyword (wallet, customs, defi, quality)"),
    category: z.string().optional().describe("Filter by category: defi_crypto, customs_logistics, quality, finance, hr, legal_compliance, manufacturing, agent_infra, equipment_homologation, analytics, general"),
    max_cost: z.number().optional().describe("Max cost per call in USD (optional, default: no limit)"),
    limit: z.number().optional().describe("Max results (default 20)"),
  },
  async (input) => {
    let results = [...CARDS];
    if (input.query) {
      const q = input.query.toLowerCase();
      results = results.filter(c =>
        c.cap.toLowerCase().includes(q) ||
        c.task.toLowerCase().includes(q) ||
        (c.description || "").toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q)
      );
    }
    if (input.category) {
      results = results.filter(c => c.category === input.category);
    }
    if (input.max_cost) {
      results = results.filter(c => c.cost <= input.max_cost);
    }
    results = results.slice(0, input.limit || 20);
    return {
      content: [{
        type: "text",
        text: JSON.stringify({ count: results.length, capabilities: results }, null, 2),
      }],
    };
  }
);

// Tool 2: Get capability details
server.tool(
  "get_capability",
  "Get full details of a specific Bankr x402 capability by name.",
  {
    name: z.string().describe("Capability name (e.g., wallet-risk-score, customs-calculate)"),
  },
  async (input) => {
    const card = CARDS.find(c => c.cap === input.name);
    if (!card) {
      return { content: [{ type: "text", text: `Capability "${input.name}" not found. Use search_capabilities to find available capabilities.` }] };
    }
    return { content: [{ type: "text", text: JSON.stringify(card, null, 2) }] };
  }
);

// Tool 3: List all categories
server.tool(
  "list_categories",
  "List all capability categories with counts.",
  {
    _unused: z.string().optional().describe("Not used"),
  },
  async () => {
    const cats = {};
    for (const c of CARDS) {
      cats[c.category] = (cats[c.category] || 0) + 1;
    }
    return { content: [{ type: "text", text: JSON.stringify(cats, null, 2) }] };
  }
);

// Tool 4: List tasks
server.tool(
  "list_tasks",
  "List all task types with capability counts.",
  {
    _unused: z.string().optional().describe("Not used"),
  },
  async () => {
    const tasks = {};
    for (const c of CARDS) {
      tasks[c.task] = (tasks[c.task] || 0) + 1;
    }
    return { content: [{ type: "text", text: JSON.stringify(tasks, null, 2) }] };
  }
);

// Tool 5: Get cards for X.com posting
server.tool(
  "get_cards_for_posting",
  "Get capability cards formatted for X.com social media posts. Returns batch of cards ready for publishing.",
  {
    category: z.string().optional().describe("Filter by category (optional)"),
    task: z.string().optional().describe("Filter by task type (optional)"),
    batch_size: z.number().optional().describe("Cards per batch (default 10)"),
    offset: z.number().optional().describe("Offset for pagination (default 0)"),
  },
  async (input) => {
    let results = [...CARDS];
    if (input.category) results = results.filter(c => c.category === input.category);
    if (input.task) results = results.filter(c => c.task === input.task);
    const offset = input.offset || 0;
    const batch = results.slice(offset, offset + (input.batch_size || 10));
    const formatted = batch.map(c => ({
      card: {
        cap: c.cap,
        task: c.task,
        when: c.when,
        gain: c.gain,
        pay: c.pay,
        cost: `$${c.cost}`,
        hub: c.hub,
      },
      tweet: formatTweet(c),
    }));
    return {
      content: [{
        type: "text",
        text: JSON.stringify({
          total: results.length,
          offset,
          batch_size: batch.length,
          cards: formatted,
        }, null, 2),
      }],
    };
  }
);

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

  return `${emoji} ${card.cap.replace(/-/g, " ")}
Task: ${card.task.replace(/_/g, " ")}
When: ${card.when.replace(/_/g, " ")}
Gain: ${card.gain.replace(/_/g, " ")}
Pay: x402 (USDC)
Cost: ${costStr}/call
Hub: ${card.hub}

#x402 #AIagent #Bankr #DeFi #Web3`;
}

// Start
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error(`Bankr Registry MCP — ${CARDS.length} capabilities loaded`);
}

main().catch(console.error);
