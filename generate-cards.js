#!/usr/bin/env node
/**
 * Generate cards.json from bankr.x402.json config.
 * Run: node generate-cards.js
 */

import { readFileSync, writeFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const BANKR_WALLET = "0xc521cc3eae2a6a3cde11c8bde0b46006d6847360";
const HUB_BASE = `https://bankr.bot/x402/${BANKR_WALLET}`;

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
  const d = (desc || "").toLowerCase();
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

// Load config
const configPath = join(__dirname, "../../bankr.x402.json");
const config = JSON.parse(readFileSync(configPath, "utf8"));

const cards = Object.entries(config.services).map(([name, svc]) => ({
  cap: name,
  task: inferTask(name, svc.description),
  when: inferWhen(name),
  gain: inferGain(name, svc.description),
  pay: "x402",
  cost: parseFloat(svc.price) || 0.01,
  hub: `${HUB_BASE}/${name}`,
  description: svc.description,
  category: inferCategory(name),
}));

const outPath = join(__dirname, "cards.json");
writeFileSync(outPath, JSON.stringify(cards, null, 2));

// Stats
const cats = {};
const tasks = {};
for (const c of cards) {
  cats[c.category] = (cats[c.category] || 0) + 1;
  tasks[c.task] = (tasks[c.task] || 0) + 1;
}

console.log(`Generated ${cards.length} capability cards → cards.json`);
console.log("\nCategories:");
for (const [k, v] of Object.entries(cats).sort((a, b) => b[1] - a[1])) {
  console.log(`  ${k}: ${v}`);
}
console.log("\nTasks:");
for (const [k, v] of Object.entries(tasks).sort((a, b) => b[1] - a[1])) {
  console.log(`  ${k}: ${v}`);
}
